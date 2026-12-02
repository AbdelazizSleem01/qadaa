import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { requireAdmin } from '@/lib/session';
import { User } from '@/models/User';
import { PrayerLog } from '@/models/PrayerLog';
import { WeekArchive } from '@/models/WeekArchive';
import { getOrCreateSettings } from '@/models/AppSettings';
import { Notification } from '@/models/Notification';
import { PushSubscription } from '@/models/PushSubscription';
import { autoArchivePastWeeks, buildLeaderboard } from '@/lib/leaderboard';
import { getCurrentWeekKey, getWeekRangeArabic } from '@/lib/week';
import { roundPoints } from '@/lib/prayers';
import { sendPushToUsers } from '@/lib/push';
import { sendDailyQadaaReminder } from '@/lib/dailyReminder';
import { invalidateServerCachePrefix } from '@/lib/serverCache';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    await autoArchivePastWeeks();

    const currentWeekKey = getCurrentWeekKey();

    const [
      settings,
      users,
      totalLogsCount,
      weekLogsCount,
      recentLogs,
      allLeaderboard,
      archives,
    ] = await Promise.all([
      getOrCreateSettings(),
      User.find().sort({ createdAt: 1 }).limit(200).lean(),
      PrayerLog.countDocuments(),
      PrayerLog.countDocuments({ weekKey: currentWeekKey }),
      PrayerLog.find()
        .sort({ createdAt: -1 })
        .limit(30)
        .populate('userId', 'name email')
        .lean(),
      buildLeaderboard('all'),
      WeekArchive.find().sort({ weekKey: -1 }).limit(15).lean(),
    ]);

    const statsMap = new Map(allLeaderboard.map((s) => [s.userId, s]));

    return NextResponse.json({
      kpis: {
        totalMembers: users.length,
        activeMembers: users.filter((u) => u.isActive && u.inviteVerified).length,
        totalPrayersAllTime: totalLogsCount,
        totalPrayersThisWeek: weekLogsCount,
        currentWeekRange: getWeekRangeArabic(currentWeekKey),
      },
      settings: {
        groupName: settings.groupName,
        inviteCode: settings.inviteCode,
        currentPrizeNote: settings.currentPrizeNote,
      },
      members: users.map((u) => {
        const uid = u._id.toString();
        const st = statsMap.get(uid);
        return {
          id: uid,
          name: u.name,
          email: u.email,
          role: u.role,
          provider: u.provider,
          inviteVerified: u.inviteVerified,
          isActive: u.isActive,
          hiddenFromLeaderboard: Boolean(u.hiddenFromLeaderboard),
          allPoints: st?.points ?? 0,
          allPrayers: st?.totalPrayers ?? 0,
          createdAt: u.createdAt,
        };
      }),
      recentLogs: recentLogs.map((l) => {
        const populated = l.userId as unknown as
          | { _id: mongoose.Types.ObjectId; name?: string; email?: string }
          | null;
        return {
          id: l._id.toString(),
          userId: populated?._id?.toString() ?? '',
          userName: populated?.name ?? 'عضو',
          prayerType: l.prayerType,
          points: l.points,
          weekKey: l.weekKey,
          dayKey: l.dayKey,
          createdAt: l.createdAt,
        };
      }),
      archives: archives.map((a) => ({
        id: a._id.toString(),
        weekKey: a.weekKey,
        weekRange: getWeekRangeArabic(a.weekKey),
        winnerName: a.winnerName,
        winnerPoints: roundPoints(a.winnerPoints),
        prizeNote: a.prizeNote,
      })),
    });
  } catch (err) {
    console.error('GET /api/admin error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل لوحة الأدمن' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const action = body?.action;

    if (action === 'update_settings') {
      const settings = await getOrCreateSettings();
      if (typeof body.groupName === 'string' && body.groupName.trim()) {
        settings.groupName = body.groupName.trim();
      }
      if (typeof body.inviteCode === 'string' && body.inviteCode.trim().length >= 3) {
        settings.inviteCode = body.inviteCode.trim().toUpperCase();
      }
      if (typeof body.currentPrizeNote === 'string') {
        settings.currentPrizeNote = body.currentPrizeNote.trim();
      }
      await settings.save();
      invalidateServerCachePrefix('leaderboard:');
      return NextResponse.json({ ok: true, settings });
    }

    if (action === 'update_member') {
      const memberId = body?.memberId;
      if (!mongoose.Types.ObjectId.isValid(memberId)) {
        return NextResponse.json({ error: 'معرف العضو غير صالح' }, { status: 400 });
      }
      if (memberId === auth.user._id.toString() && body.isActive === false) {
        return NextResponse.json(
          { error: 'لا يمكنك إيقاف حسابك الشخصي' },
          { status: 400 }
        );
      }

      const member = await User.findById(memberId);
      if (!member) {
        return NextResponse.json({ error: 'العضو غير موجود' }, { status: 404 });
      }

      if (body.role === 'admin' || body.role === 'member') {
        if (memberId === auth.user._id.toString() && body.role !== 'admin') {
          return NextResponse.json(
            { error: 'لا يمكنك إزالة صلاحية الأدمن عن نفسك' },
            { status: 400 }
          );
        }
        member.role = body.role;
      }
      if (typeof body.isActive === 'boolean') {
        member.isActive = body.isActive;
      }
      if (typeof body.inviteVerified === 'boolean') {
        member.inviteVerified = body.inviteVerified;
      }
      if (typeof body.hiddenFromLeaderboard === 'boolean') {
        member.hiddenFromLeaderboard = body.hiddenFromLeaderboard;
      }

      await member.save();
      invalidateServerCachePrefix('leaderboard:');
      return NextResponse.json({ ok: true });
    }

    if (action === 'reset_password') {
      const memberId = body?.memberId;
      const newPassword =
        typeof body?.newPassword === 'string' ? body.newPassword : '';

      if (!mongoose.Types.ObjectId.isValid(memberId)) {
        return NextResponse.json(
          { error: 'معرف العضو غير صالح' },
          { status: 400 }
        );
      }

      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' },
          { status: 400 }
        );
      }

      const member = await User.findById(memberId);
      if (!member) {
        return NextResponse.json(
          { error: 'العضو غير موجود' },
          { status: 404 }
        );
      }

      member.passwordHash = await bcrypt.hash(newPassword, 10);
      await member.save();
      invalidateServerCachePrefix('leaderboard:');
      return NextResponse.json({ ok: true });
    }

    if (action === 'update_archive_prize') {
      const archiveId = body?.archiveId;
      if (!mongoose.Types.ObjectId.isValid(archiveId)) {
        return NextResponse.json({ error: 'معرف الأسبوع غير صالح' }, { status: 400 });
      }
      await WeekArchive.findByIdAndUpdate(archiveId, {
        prizeNote: typeof body.prizeNote === 'string' ? body.prizeNote.trim() : '',
      });
      invalidateServerCachePrefix('champions:');
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (err) {
    console.error('PATCH /api/admin error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء تنفيذ التعديل' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const action = body?.action;

    if (action === 'broadcast') {
      const title = typeof body?.title === 'string' ? body.title.trim() : '';
      const message = typeof body?.message === 'string' ? body.message.trim() : '';

      if (!title || !message) {
        return NextResponse.json(
          { error: 'يرجى كتابة عنوان ونص التنبيه' },
          { status: 400 }
        );
      }

      await Notification.create({
        userId: null,
        type: 'admin',
        title,
        message,
      });

      await sendPushToUsers('all', {
        title,
        body: message,
        url: '/',
      });

      return NextResponse.json({ ok: true }, { status: 201 });
    }

    if (action === 'archive_past_weeks') {
      await autoArchivePastWeeks(true);
      return NextResponse.json({ ok: true });
    }

    if (action === 'send_daily_reminder') {
      const result = await sendDailyQadaaReminder({ force: true });
      return NextResponse.json({ ok: true, ...result }, { status: 201 });
    }

    return NextResponse.json({ error: 'إجراء غير معروف' }, { status: 400 });
  } catch (err) {
    console.error('POST /api/admin error:', err);
    return NextResponse.json(
      { error: 'تعذر تنفيذ الطلب' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const memberId = typeof body?.memberId === 'string' ? body.memberId : '';

    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return NextResponse.json(
        { error: 'معرف العضو غير صالح' },
        { status: 400 }
      );
    }

    if (memberId === auth.user._id.toString()) {
      return NextResponse.json(
        { error: 'لا يمكنك حذف حسابك الشخصي' },
        { status: 400 }
      );
    }

    const member = await User.findById(memberId);
    if (!member) {
      return NextResponse.json({ error: 'العضو غير موجود' }, { status: 404 });
    }

    await Promise.all([
      User.deleteOne({ _id: member._id }),
      PrayerLog.deleteMany({ userId: member._id }),
      PushSubscription.deleteMany({ userId: member._id }),
      Notification.deleteMany({ userId: member._id }),
    ]);

    invalidateServerCachePrefix('leaderboard:');
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/admin error:', err);
    return NextResponse.json(
      { error: 'تعذر حذف الحساب' },
      { status: 500 }
    );
  }
}
