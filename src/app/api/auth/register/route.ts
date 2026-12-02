import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/lib/mongodb';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { User } from '@/models/User';
import { getOrCreateSettings } from '@/models/AppSettings';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rate = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'تم تجاوز عدد المحاولات المسموح بها، حاول بعد قليل' },
        { status: 429 }
      );
    }
    const body = await req.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const inviteCode = typeof body?.inviteCode === 'string' ? body.inviteCode.trim() : '';

    if (name.length < 2) {
      return NextResponse.json(
        { error: 'الاسم يجب أن يكون حرفين على الأقل' },
        { status: 400 }
      );
    }

    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { error: 'يرجى إدخال بريد إلكتروني صحيح' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' },
        { status: 400 }
      );
    }

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json(
        { error: 'هذا البريد الإلكتروني مسجل بالفعل' },
        { status: 409 }
      );
    }

    const totalUsers = await User.countDocuments();
    const isFirstUser = totalUsers === 0;

    if (!isFirstUser) {
      const settings = await getOrCreateSettings();
      if (inviteCode.toUpperCase() !== settings.inviteCode.trim().toUpperCase()) {
        return NextResponse.json(
          { error: 'كود الدعوة غير صحيح، اطلبه من الأدمن' },
          { status: 403 }
        );
      }
    } else {
      // Initialize global settings alongside the first admin user
      await getOrCreateSettings();
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email,
      passwordHash,
      provider: 'credentials',
      role: isFirstUser ? 'admin' : 'member',
      inviteVerified: true,
      isActive: true,
    });

    return NextResponse.json(
      {
        ok: true,
        isFirstAdmin: isFirstUser,
        user: {
          id: newUser._id.toString(),
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Register error:', err);
    return NextResponse.json(
      { error: 'حدث خطأ أثناء إنشاء الحساب' },
      { status: 500 }
    );
  }
}
