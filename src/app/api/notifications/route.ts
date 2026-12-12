import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/session';
import { Notification } from '@/models/Notification';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const userIdStr = auth.user._id.toString();

    const items = await Notification.find({
      $or: [{ userId: auth.user._id }, { userId: null }],
      deletedBy: { $ne: userIdStr },
    })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const mapped = items.map((n) => {
      const isRead = Array.isArray(n.readBy) && n.readBy.includes(userIdStr);
      return {
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        message: n.message,
        link: n.link,
        isBroadcast: n.userId === null,
        isRead,
        createdAt: n.createdAt,
      };
    });

    const unreadCount = mapped.filter((n) => !n.isRead).length;

    return NextResponse.json({
      unreadCount,
      notifications: mapped,
    });
  } catch (err) {
    console.error('GET /api/notifications error:', err);
    return NextResponse.json(
      { error: 'تعذر تحميل الإشعارات' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const userIdStr = auth.user._id.toString();

    const body = await req.json();
    const notificationId =
      typeof body?.id === 'string' ? body.id : undefined;

    if (notificationId && mongoose.Types.ObjectId.isValid(notificationId)) {
      await Notification.updateOne(
        {
          _id: notificationId,
          $or: [{ userId: auth.user._id }, { userId: null }],
        },
        { $addToSet: { readBy: userIdStr } }
      );
    } else {
      await Notification.updateMany(
        {
          $or: [{ userId: auth.user._id }, { userId: null }],
        },
        { $addToSet: { readBy: userIdStr } }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('PATCH /api/notifications error:', err);
    return NextResponse.json(
      { error: 'تعذر تحديث حالة الإشعارات' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const userIdStr = auth.user._id.toString();

    const body = await req.json().catch(() => ({}));
    const notificationId =
      typeof body?.id === 'string' ? body.id : undefined;

    if (notificationId && mongoose.Types.ObjectId.isValid(notificationId)) {
      const target = await Notification.findOne({
        _id: notificationId,
        $or: [{ userId: auth.user._id }, { userId: null }],
      });

      if (!target) {
        return NextResponse.json(
          { error: 'الإشعار غير موجود' },
          { status: 404 }
        );
      }

      if (target.userId) {
        await Notification.deleteOne({ _id: target._id });
      } else {
        await Notification.updateOne(
          { _id: target._id },
          { $addToSet: { deletedBy: userIdStr } }
        );
      }
    } else {
      await Promise.all([
        Notification.deleteMany({ userId: auth.user._id }),
        Notification.updateMany(
          { userId: null },
          { $addToSet: { deletedBy: userIdStr } }
        ),
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/notifications error:', err);
    return NextResponse.json(
      { error: 'تعذر حذف الإشعارات' },
      { status: 500 }
    );
  }
}
