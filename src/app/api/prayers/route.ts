import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import { PrayerLog } from '@/models/PrayerLog';
import { Notification } from '@/models/Notification';
import {
  emptyBreakdown,
  FULL_DAY_POINTS,
  isValidPrayerType,
  PRAYER_MAP,
  PRAYER_TYPES,
  roundPoints,
  type PrayerType,
} from '@/lib/prayers';
import {
  calculateStreak,
  getCairoDayKey,
  getCurrentWeekKey,
} from '@/lib/week';
import { buildLeaderboard } from '@/lib/leaderboard';
import { sendPushToUsers } from '@/lib/push';

export const dynamic = 'force-dynamic';

const MILESTONES = [10, 25, 50, 100, 250, 500, 1000, 2500];

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const now = new Date();
    const weekKey = getCurrentWeekKey(now);
    const todayKey = getCairoDayKey(now);

    const [recentLogs, allUserLogs] = await Promise.all([
      PrayerLog.find({ userId: user._id })
        .sort({ createdAt: -1 })
        .limit(25)
        .lean(),
      PrayerLog.find({ userId: user._id })
        .select('prayerType points weekKey dayKey')
        .lean(),
    ]);

    let weekPoints = 0;
    let weekPrayers = 0;
    let todayPoints = 0;
    let todayPrayers = 0;
    let allPoints = 0;
    const breakdown = emptyBreakdown();
    const dayKeys: string[] = [];

    for (const log of allUserLogs) {
      allPoints += log.points;
      breakdown[log.prayerType as PrayerType] += 1;
      dayKeys.push(log.dayKey);
      if (log.weekKey === weekKey) {
        weekPoints += log.points;
        weekPrayers += 1;
      }
      if (log.dayKey === todayKey) {
        todayPoints += log.points;
        todayPrayers += 1;
      }
    }

    return NextResponse.json({
      recentLogs: recentLogs.map((l) => ({
        id: l._id.toString(),
        prayerType: l.prayerType,
        points: l.points,
        dayKey: l.dayKey,
        weekKey: l.weekKey,
        createdAt: l.createdAt,
      })),
      stats: {
        weekPoints: roundPoints(weekPoints),
        weekPrayers,
        todayPoints: roundPoints(todayPoints),
        todayPrayers,
        allPoints: roundPoints(allPoints),
        allPrayers: allUserLogs.length,
        breakdown,
        streak: calculateStreak(dayKeys, now),
        personalGoalDays: user.personalGoalDays || 0,
      },
    });
  } catch (err) {
    console.error('GET /api/prayers error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل سجل الصلوات' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = await req.json();
    const mode = body?.mode === 'full_day' ? 'full_day' : 'single';
    const prayerType = body?.prayerType;

    if (mode === 'single' && !isValidPrayerType(prayerType)) {
      return NextResponse.json(
        { error: 'نوع الصلاة غير صحيح' },
        { status: 400 }
      );
    }

    const now = new Date();
    const weekKey = getCurrentWeekKey(now);
    const dayKey = getCairoDayKey(now);

    const beforeStandings = await buildLeaderboard('week', weekKey);
    const myBefore = beforeStandings.find((s) => s.userId === user._id.toString());
    const myBeforePoints = myBefore?.points ?? 0;
    const beforeAllCount = await PrayerLog.countDocuments({ userId: user._id });

    const typesToInsert: PrayerType[] =
      mode === 'full_day' ? [...PRAYER_TYPES] : [prayerType as PrayerType];

    const docs = typesToInsert.map((pt) => ({
      userId: user._id,
      prayerType: pt,
      points: PRAYER_MAP[pt].points,
      weekKey,
      dayKey,
    }));

    const inserted = await PrayerLog.insertMany(docs);
    const addedPoints =
      mode === 'full_day'
        ? FULL_DAY_POINTS
        : PRAYER_MAP[prayerType as PrayerType].points;
    const myAfterPoints = roundPoints(myBeforePoints + addedPoints);
    const afterAllCount = beforeAllCount + inserted.length;

    // Notify friends overtaken by this log
    const overtaken = beforeStandings.filter(
      (s) =>
        s.userId !== user._id.toString() &&
        s.points > 0 &&
        myBeforePoints <= s.points &&
        myAfterPoints > s.points
    );

    if (overtaken.length > 0) {
      const topOvertaken = overtaken.slice(0, 3);
      const overtakeBody = `سبقك ${user.name} في ترتيب هذا الأسبوع وأصبح رصيده ${myAfterPoints} نقطة — شد حيلك!`;

      await Notification.insertMany(
        topOvertaken.map((friend) => ({
          userId: friend.userId,
          type: 'overtake' as const,
          title: 'تغيّر في الترتيب الأسبوعي!',
          message: overtakeBody,
        }))
      );

      await sendPushToUsers(
        topOvertaken.map((friend) => friend.userId),
        {
          title: 'تغيّر في الترتيب الأسبوعي!',
          body: overtakeBody,
          url: '/',
        }
      );
    }

    // Check personal milestone
    const crossedMilestone = MILESTONES.find(
      (m) => beforeAllCount < m && afterAllCount >= m
    );
    if (crossedMilestone) {
      const milestoneTitle = `إنجاز جديد: ${crossedMilestone} صلاة مقضية!`;
      const milestoneBody = `ما شاء الله! وصلت إلى ${crossedMilestone} صلاة فائتة مقضية. تقبل الله منك وأعانك على الثبات.`;

      await Notification.create({
        userId: user._id,
        type: 'milestone',
        title: milestoneTitle,
        message: milestoneBody,
      });

      await sendPushToUsers([user._id.toString()], {
        title: milestoneTitle,
        body: milestoneBody,
        url: '/profile',
      });
    }

    return NextResponse.json(
      {
        ok: true,
        mode,
        addedPoints,
        logIds: inserted.map((l) => l._id.toString()),
        milestoneReached: crossedMilestone ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/prayers error:', err);
    return NextResponse.json(
      { error: 'تعذر تسجيل الصلاة' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = await req.json();
    const ids: string[] = Array.isArray(body?.ids)
      ? body.ids.filter((id: unknown): id is string => typeof id === 'string')
      : [];

    if (!ids.length) {
      return NextResponse.json({ error: 'لا توجد سجلات للحذف' }, { status: 400 });
    }

    const filter =
      user.role === 'admin'
        ? { _id: { $in: ids } }
        : { _id: { $in: ids }, userId: user._id };

    const result = await PrayerLog.deleteMany(filter);

    return NextResponse.json({
      ok: true,
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error('DELETE /api/prayers error:', err);
    return NextResponse.json(
      { error: 'تعذر التراجع عن التسجيل' },
      { status: 500 }
    );
  }
}
