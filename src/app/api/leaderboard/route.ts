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

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const scope = searchParams.get('scope') === 'all' ? 'all' : 'week';

    await autoArchivePastWeeks();

    const weekKey = getCurrentWeekKey();
    const [standings, settings, totalGroupPrayers] = await Promise.all([
      buildLeaderboard(scope, weekKey),
      getOrCreateSettings(),
      PrayerLog.countDocuments(),
    ]);

    return NextResponse.json({
      scope,
      weekKey,
      weekRange: getWeekRangeArabic(weekKey),
      timeRemaining: getTimeRemainingInWeek(),
      groupName: settings.groupName,
      currentPrizeNote: settings.currentPrizeNote,
      totalGroupPrayers,
      standings,
    });
  } catch (err) {
    console.error('GET /api/leaderboard error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل الترتيب اللايف' },
      { status: 500 }
    );
  }
}
