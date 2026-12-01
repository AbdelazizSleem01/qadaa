import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { sendDailyQadaaReminder } from '@/lib/dailyReminder';

export const dynamic = 'force-dynamic';

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return true;

  const authHeader = req.headers.get('authorization') || '';
  if (authHeader === `Bearer ${secret}`) return true;

  const { searchParams } = new URL(req.url);
  if (searchParams.get('secret') === secret) return true;

  return false;
}

async function handleCron(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'غير مصرح' }, { status: 401 });
  }

  try {
    await connectDB();
    const result = await sendDailyQadaaReminder();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error('Cron daily-reminder error:', err);
    return NextResponse.json(
      { error: 'تعذر إرسال التذكير اليومي' },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  return handleCron(req);
}

export async function POST(req: Request) {
  return handleCron(req);
}
