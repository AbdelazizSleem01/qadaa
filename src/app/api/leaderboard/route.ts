import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import {
  autoArchivePastWeeks,
  buildLeaderboard,
  getCurrentMonthlyTitleHolder,
  type LeaderboardEntry,
} from '@/lib/leaderboard';
import { getOrCreateSettings } from '@/models/AppSettings';
import {
  getCurrentWeekKey,
  getTimeRemainingInWeek,
  getWeekRangeArabic,
} from '@/lib/week';
import { getServerCache, setServerCache } from '@/lib/serverCache';

export const dynamic = 'force-dynamic';

const LEADERBOARD_TTL_MS = 12 * 1000;

interface CachedLeaderboardRaw {
  scope: 'week' | 'all';
  weekKey: string;
  weekRange: string;
  groupName: string;
  currentPrizeNote: string;
  standings: LeaderboardEntry[];
  monthlyHolderId: string | null;
  monthlyTitleText: string | null;
}

function maskStandingsForUser(
  standings: LeaderboardEntry[],
  currentUserId: string,
  monthlyHolderId: string | null,
  monthlyTitleText: string | null
) {
  // Sort with current user first, then alphabetically by name so rank order is never leaked
  const ordered = [...standings].sort((a, b) => {
    if (a.userId === currentUserId) return -1;
    if (b.userId === currentUserId) return 1;
    return a.name.localeCompare(b.name, 'ar');
  });

  return ordered.map((s) => {
    const isMe = s.userId === currentUserId;
    const isMonthlyWinner = Boolean(monthlyHolderId && s.userId === monthlyHolderId);
    return {
      userId: s.userId,
      name: s.name,
      image: s.image,
      role: s.role,
      streak: s.streak,
      hasActivity: s.totalPrayers > 0,
      isHiddenStats: !isMe,
      monthlyTitle: isMonthlyWinner ? monthlyTitleText : null,
      rank: null,
      points: isMe ? s.points : null,
      totalPrayers: isMe ? s.totalPrayers : null,
      breakdown: isMe ? s.breakdown : null,
    };
  });
}

export async function GET(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const currentUserId = auth.user._id.toString();

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get('scope') === 'all' ? 'all' : 'week';

    const weekKey = getCurrentWeekKey();
    const cacheKey = `leaderboard:${scope}:${weekKey}`;
    let raw = getServerCache<CachedLeaderboardRaw>(cacheKey);

    if (!raw) {
      await autoArchivePastWeeks();

      const [standings, settings, monthlyHolder] = await Promise.all([
        buildLeaderboard(scope, weekKey),
        getOrCreateSettings(),
        getCurrentMonthlyTitleHolder(),
      ]);

      raw = {
        scope,
        weekKey,
        weekRange: getWeekRangeArabic(weekKey),
        groupName: settings.groupName,
        currentPrizeNote: settings.currentPrizeNote,
        standings,
        monthlyHolderId: monthlyHolder?.userId ?? null,
        monthlyTitleText: monthlyHolder
          ? `${monthlyHolder.title} (${monthlyHolder.monthLabel})`
          : null,
      };

      setServerCache(cacheKey, raw, LEADERBOARD_TTL_MS);
    }

    return NextResponse.json({
      scope: raw.scope,
      weekKey: raw.weekKey,
      weekRange: raw.weekRange,
      timeRemaining: getTimeRemainingInWeek(),
      groupName: raw.groupName,
      currentPrizeNote: raw.currentPrizeNote,
      totalGroupPrayers: null,
      standings: maskStandingsForUser(
        raw.standings,
        currentUserId,
        raw.monthlyHolderId,
        raw.monthlyTitleText
      ),
    });
  } catch (err) {
    console.error('GET /api/leaderboard error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل الترتيب اللايف' },
      { status: 500 }
    );
  }
}
