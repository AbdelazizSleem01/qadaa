import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import { autoArchivePastWeeks, buildLeaderboard } from '@/lib/leaderboard';
import { getOrCreateSettings } from '@/models/AppSettings';
import { PrayerLog } from '@/models/PrayerLog';
import {
  getCurrentWeekKey,
  getTimeRemainingInWeek,
  getWeekRangeArabic,
} from '@/lib/week';
import { getServerCache, setServerCache } from '@/lib/serverCache';

export const dynamic = 'force-dynamic';

const LEADERBOARD_TTL_MS = 12 * 1000;

export async function GET(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get('scope') === 'all' ? 'all' : 'week';

    const weekKey = getCurrentWeekKey();
    const cacheKey = `leaderboard:${scope}:${weekKey}`;
    const cached = getServerCache<Record<string, unknown>>(cacheKey);
    if (cached) {
      return NextResponse.json({
        ...cached,
        timeRemaining: getTimeRemainingInWeek(),
      });
    }

    await autoArchivePastWeeks();

    const [standings, settings, totalGroupPrayers] = await Promise.all([
      buildLeaderboard(scope, weekKey),
      getOrCreateSettings(),
      PrayerLog.countDocuments(),
    ]);

    const payload = {
      scope,
      weekKey,
      weekRange: getWeekRangeArabic(weekKey),
      timeRemaining: getTimeRemainingInWeek(),
      groupName: settings.groupName,
      currentPrizeNote: settings.currentPrizeNote,
      totalGroupPrayers,
      standings,
    };

    setServerCache(cacheKey, payload, LEADERBOARD_TTL_MS);

    return NextResponse.json(payload);
  } catch (err) {
    console.error('GET /api/leaderboard error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل الترتيب اللايف' },
      { status: 500 }
    );
  }
}
