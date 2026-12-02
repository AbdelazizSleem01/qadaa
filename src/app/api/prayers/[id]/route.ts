import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAuth } from '@/lib/session';
import { PrayerLog } from '@/models/PrayerLog';
import { invalidateServerCachePrefix } from '@/lib/serverCache';

export const dynamic = 'force-dynamic';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: 'معرف السجل غير صالح' }, { status: 400 });
    }

    const log = await PrayerLog.findById(id);
    if (!log) {
      return NextResponse.json({ error: 'السجل غير موجود' }, { status: 404 });
    }

    if (log.userId.toString() !== user._id.toString() && user.role !== 'admin') {
      return NextResponse.json(
        { error: 'غير مسموح لك بحذف هذا السجل' },
        { status: 403 }
      );
    }

    await PrayerLog.deleteOne({ _id: log._id });
    invalidateServerCachePrefix('leaderboard:');

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/prayers/[id] error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء حذف السجل' },
      { status: 500 }
    );
  }
}
