import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { connectDB } from '@/lib/mongodb';
import { checkRateLimit } from '@/lib/rateLimit';
import { User } from '@/models/User';
import { getOrCreateSettings } from '@/models/AppSettings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
    }

    const rate = checkRateLimit(`invite:${session.user.id}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'تم تجاوز عدد المحاولات المسموح بها، حاول بعد قليل' },
        { status: 429 }
      );
    }

    const body = await req.json();
    const inviteCode = typeof body?.inviteCode === 'string' ? body.inviteCode.trim() : '';

    if (!inviteCode) {
      return NextResponse.json(
        { error: 'يرجى إدخال كود الدعوة' },
        { status: 400 }
      );
    }

    await connectDB();
    const settings = await getOrCreateSettings();

    if (inviteCode.toUpperCase() !== settings.inviteCode.trim().toUpperCase()) {
      return NextResponse.json(
        { error: 'كود الدعوة غير صحيح' },
        { status: 403 }
      );
    }

    await User.findByIdAndUpdate(session.user.id, {
      inviteVerified: true,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Verify invite error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء التحقق من كود الدعوة' },
      { status: 500 }
    );
  }
}
