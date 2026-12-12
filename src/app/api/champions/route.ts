import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import {
  autoArchivePastMonths,
  autoArchivePastWeeks,
} from '@/lib/leaderboard';
import { WeekArchive } from '@/models/WeekArchive';
import { MonthArchive } from '@/models/MonthArchive';
import { User } from '@/models/User';
import { getMonthArabicLabel, getWeekRangeArabic } from '@/lib/week';
import { roundPoints } from '@/lib/prayers';
import { getServerCache, setServerCache } from '@/lib/serverCache';

export const dynamic = 'force-dynamic';

const CHAMPIONS_TTL_MS = 5 * 60 * 1000;

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const cached = getServerCache<Record<string, unknown>>('champions:summary:v2');
    if (cached) {
      return NextResponse.json(cached);
    }

    await Promise.all([autoArchivePastWeeks(), autoArchivePastMonths()]);

    const [archives, monthArchives] = await Promise.all([
      WeekArchive.find().sort({ weekKey: -1 }).limit(52).lean(),
      MonthArchive.find().sort({ monthKey: -1 }).limit(24).lean(),
    ]);

    const winsMap = new Map<
      string,
      { userId: string; name: string; wins: number; totalWinnerPoints: number }
    >();

    for (const arch of archives) {
      if (!arch.winnerUserId) continue;
      const uid = arch.winnerUserId.toString();
      const existing = winsMap.get(uid);
      if (existing) {
        existing.wins += 1;
        existing.totalWinnerPoints = roundPoints(
          existing.totalWinnerPoints + arch.winnerPoints
        );
      } else {
        winsMap.set(uid, {
          userId: uid,
          name: arch.winnerName,
          wins: 1,
          totalWinnerPoints: roundPoints(arch.winnerPoints),
        });
      }
    }

    const winnerIds = Array.from(winsMap.keys());
    const winnerUsers = winnerIds.length
      ? await User.find({ _id: { $in: winnerIds } })
          .select('_id image')
          .lean()
      : [];
    const imageById = new Map(
      winnerUsers.map((u) => [u._id.toString(), u.image])
    );

    const hallOfFame = Array.from(winsMap.values())
      .map((entry) => ({
        ...entry,
        image: imageById.get(entry.userId),
      }))
      .sort((a, b) => {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.totalWinnerPoints - a.totalWinnerPoints;
      });

    const mappedMonthArchives = monthArchives.map((m) => ({
      id: m._id.toString(),
      monthKey: m.monthKey,
      monthLabel: getMonthArabicLabel(m.monthKey),
      title: m.title || 'بطل الشهر',
      winnerName: m.winnerName,
      winnerImage: m.winnerImage,
      winnerPrayersCount: m.winnerPrayersCount,
      winnerPoints: roundPoints(m.winnerPoints),
    }));

    const payload = {
      currentMonthHolder: mappedMonthArchives[0] ?? null,
      monthArchives: mappedMonthArchives,
      hallOfFame,
      archives: archives.map((a) => ({
        id: a._id.toString(),
        weekKey: a.weekKey,
        weekRange: getWeekRangeArabic(a.weekKey),
        winnerName: a.winnerName,
        winnerPoints: roundPoints(a.winnerPoints),
        winnerPrayersCount: a.winnerPrayersCount,
        prizeNote: a.prizeNote,
        finalizedAt: a.finalizedAt,
        standings: a.standings.map((s, idx) => ({
          rank: idx + 1,
          userId: s.userId.toString(),
          name: s.name,
          image: s.image,
          points: roundPoints(s.points),
          totalPrayers: s.totalPrayers,
          breakdown: s.breakdown,
        })),
      })),
    };

    setServerCache('champions:summary:v2', payload, CHAMPIONS_TTL_MS);

    return NextResponse.json(payload);
  } catch (err) {
    console.error('GET /api/champions error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل سجل الأبطال' },
      { status: 500 }
    );
  }
}
