import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import { PrayerLog } from '@/models/PrayerLog';
import { WeekArchive } from '@/models/WeekArchive';
import { emptyBreakdown, roundPoints, type PrayerType } from '@/lib/prayers';
import { calculateStreak, getCurrentWeekKey } from '@/lib/week';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const now = new Date();
    const weekKey = getCurrentWeekKey(now);

    const [logs, winsCount] = await Promise.all([
      PrayerLog.find({ userId: user._id })
        .select('prayerType points weekKey dayKey')
        .lean(),
      WeekArchive.countDocuments({ winnerUserId: user._id }),
    ]);

    let weekPoints = 0;
    let weekPrayers = 0;
    let allPoints = 0;
    const weekBreakdown = emptyBreakdown();
    const allBreakdown = emptyBreakdown();
    const dayKeys: string[] = [];

    for (const log of logs) {
      const pt = log.prayerType as PrayerType;
      allPoints += log.points;
      allBreakdown[pt] += 1;
      dayKeys.push(log.dayKey);

      if (log.weekKey === weekKey) {
        weekPoints += log.points;
        weekPrayers += 1;
        weekBreakdown[pt] += 1;
      }
    }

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
        weekPoints: roundPoints(weekPoints),
        weekPrayers,
        weekBreakdown,
        allPoints: roundPoints(allPoints),
        allPrayers: logs.length,
        allBreakdown,
        streak: calculateStreak(dayKeys, now),
        uniqueDays: new Set(dayKeys).size,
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
