import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/session';
import { PushSubscription } from '@/models/PushSubscription';
import { isWebPushConfigured } from '@/lib/push';

export const dynamic = 'force-dynamic';

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.googleapis.com',
  '.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com',
  '.onesignal.com',
];

function isTrustedPushEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PUSH_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix)
    );
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const subscribedCount = await PushSubscription.countDocuments({
      userId: auth.user._id,
    });

    return NextResponse.json({
      configured: isWebPushConfigured(),
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || '',
      subscribedCount,
    });
  } catch (err) {
    console.error('GET /api/push/subscribe error:', err);
    return NextResponse.json(
      { error: 'تعذر التحقق من حالة الإشعارات' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json();
    const endpoint =
      typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';
    const p256dh =
      typeof body?.keys?.p256dh === 'string' ? body.keys.p256dh.trim() : '';
    const authKey =
      typeof body?.keys?.auth === 'string' ? body.keys.auth.trim() : '';

    if (!endpoint || !p256dh || !authKey) {
      return NextResponse.json(
        { error: 'بيانات الاشتراك في الإشعارات غير مكتملة' },
        { status: 400 }
      );
    }

    if (!isTrustedPushEndpoint(endpoint)) {
      return NextResponse.json(
        { error: 'عنوان خدمة الإشعارات غير مدعوم' },
        { status: 400 }
      );
    }

    await PushSubscription.findOneAndUpdate(
      { endpoint },
      {
        userId: auth.user._id,
        endpoint,
        keys: { p256dh, auth: authKey },
        userAgent: req.headers.get('user-agent') || undefined,
      },
      { upsert: true, new: true }
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error('POST /api/push/subscribe error:', err);
    return NextResponse.json(
      { error: 'تعذر حفظ اشتراك الإشعارات' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireAuth();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await req.json().catch(() => ({}));
    const endpoint =
      typeof body?.endpoint === 'string' ? body.endpoint.trim() : '';

    if (endpoint) {
      await PushSubscription.deleteOne({
        userId: auth.user._id,
        endpoint,
      });
    } else {
      await PushSubscription.deleteMany({ userId: auth.user._id });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/push/subscribe error:', err);
    return NextResponse.json(
      { error: 'تعذر إلغاء اشتراك الإشعارات' },
      { status: 500 }
    );
  }
}
