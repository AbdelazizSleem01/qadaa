import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import { PrayerLog } from '@/models/PrayerLog';
import { WeekArchive } from '@/models/WeekArchive';
import { roundPoints } from '@/lib/prayers';
import { calculateStreak, getCurrentWeekKey } from '@/lib/week';
import { invalidateServerCachePrefix } from '@/lib/serverCache';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const now = new Date();
    const weekKey = getCurrentWeekKey(now);

    const [aggRows, winsCount] = await Promise.all([
      PrayerLog.aggregate<{
        weekPoints: number;
        weekPrayers: number;
        allPoints: number;
        allPrayers: number;
        wFajr: number;
        wDhuhr: number;
        wAsr: number;
        wMaghrib: number;
        wIsha: number;
        aFajr: number;
        aDhuhr: number;
        aAsr: number;
        aMaghrib: number;
        aIsha: number;
        dayKeys: string[];
      }>([
        { $match: { userId: user._id } },
        {
          $group: {
            _id: null,
            allPoints: { $sum: '$points' },
            allPrayers: { $sum: 1 },
            weekPoints: {
              $sum: { $cond: [{ $eq: ['$weekKey', weekKey] }, '$points', 0] },
            },
            weekPrayers: {
              $sum: { $cond: [{ $eq: ['$weekKey', weekKey] }, 1, 0] },
            },
            wFajr: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$weekKey', weekKey] }, { $eq: ['$prayerType', 'fajr'] }] },
                  1,
                  0,
                ],
              },
            },
            wDhuhr: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$weekKey', weekKey] }, { $eq: ['$prayerType', 'dhuhr'] }] },
                  1,
                  0,
                ],
              },
            },
            wAsr: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$weekKey', weekKey] }, { $eq: ['$prayerType', 'asr'] }] },
                  1,
                  0,
                ],
              },
            },
            wMaghrib: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$weekKey', weekKey] }, { $eq: ['$prayerType', 'maghrib'] }] },
                  1,
                  0,
                ],
              },
            },
            wIsha: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$weekKey', weekKey] }, { $eq: ['$prayerType', 'isha'] }] },
                  1,
                  0,
                ],
              },
            },
            aFajr: { $sum: { $cond: [{ $eq: ['$prayerType', 'fajr'] }, 1, 0] } },
            aDhuhr: { $sum: { $cond: [{ $eq: ['$prayerType', 'dhuhr'] }, 1, 0] } },
            aAsr: { $sum: { $cond: [{ $eq: ['$prayerType', 'asr'] }, 1, 0] } },
            aMaghrib: {
              $sum: { $cond: [{ $eq: ['$prayerType', 'maghrib'] }, 1, 0] },
            },
            aIsha: { $sum: { $cond: [{ $eq: ['$prayerType', 'isha'] }, 1, 0] } },
            dayKeys: { $addToSet: '$dayKey' },
          },
        },
      ]),
      WeekArchive.countDocuments({ winnerUserId: user._id }),
    ]);

    const agg = aggRows[0];
    const weekBreakdown = {
      fajr: agg?.wFajr ?? 0,
      dhuhr: agg?.wDhuhr ?? 0,
      asr: agg?.wAsr ?? 0,
      maghrib: agg?.wMaghrib ?? 0,
      isha: agg?.wIsha ?? 0,
    };
    const allBreakdown = {
      fajr: agg?.aFajr ?? 0,
      dhuhr: agg?.aDhuhr ?? 0,
      asr: agg?.aAsr ?? 0,
      maghrib: agg?.aMaghrib ?? 0,
      isha: agg?.aIsha ?? 0,
    };
    const dayKeys = agg?.dayKeys ?? [];

    return NextResponse.json({
      profile: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        image: user.image,
        role: user.role,
        provider: user.provider,
        personalGoalDays: user.personalGoalDays || 0,
        createdAt: user.createdAt,
      },
      stats: {
        weekPoints: roundPoints(agg?.weekPoints ?? 0),
        weekPrayers: agg?.weekPrayers ?? 0,
        weekBreakdown,
        allPoints: roundPoints(agg?.allPoints ?? 0),
        allPrayers: agg?.allPrayers ?? 0,
        allBreakdown,
        streak: calculateStreak(dayKeys, now),
        uniqueDays: dayKeys.length,
        winsCount,
      },
    });
  } catch (err) {
    console.error('GET /api/profile error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل الملف الشخصي' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = await req.json();
    let updated = false;

    if (typeof body?.name === 'string') {
      const trimmed = body.name.trim();
      if (trimmed.length < 2 || trimmed.length > 60) {
        return NextResponse.json(
          { error: 'الاسم يجب أن يكون بين حرفين و 60 حرفاً' },
          { status: 400 }
        );
      }
      user.name = trimmed;
      updated = true;
    }

    if (typeof body?.personalGoalDays === 'number' && !Number.isNaN(body.personalGoalDays)) {
      const days = Math.max(0, Math.min(36500, Math.round(body.personalGoalDays)));
      user.personalGoalDays = days;
      updated = true;
    }

    if (updated) {
      await user.save();
      invalidateServerCachePrefix('leaderboard:');
    }

    return NextResponse.json({
      ok: true,
      profile: {
        name: user.name,
        personalGoalDays: user.personalGoalDays,
      },
    });
  } catch (err) {
    console.error('PATCH /api/profile error:', err);
    return NextResponse.json(
      { error: 'تعذر تحديث البيانات' },
      { status: 500 }
    );
  }
}
