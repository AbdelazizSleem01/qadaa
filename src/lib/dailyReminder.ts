import { getOrCreateSettings } from '@/models/AppSettings';
import { Notification } from '@/models/Notification';
import { getCairoDayKey } from '@/lib/week';
import { sendPushToUsers } from '@/lib/push';

export const DAILY_REMINDER_TITLE = 'تذكير آخر اليوم — قضاء الفوائت';
export const DAILY_REMINDER_MESSAGE =
  'قبل ما تنام، هل صليت حاجة من الصلوات الفائتة النهارده ونسيت تسجلها؟';

export interface DailyReminderResult {
  sent: boolean;
  dayKey: string;
  reason?: string;
}

export async function sendDailyQadaaReminder(options?: {
  force?: boolean;
}): Promise<DailyReminderResult> {
  const todayKey = getCairoDayKey();
  const settings = await getOrCreateSettings();

  if (!options?.force && settings.lastDailyReminderDayKey === todayKey) {
    return {
      sent: false,
      dayKey: todayKey,
      reason: 'already_sent_today',
    };
  }

  await Notification.create({
    userId: null,
    type: 'system',
    title: DAILY_REMINDER_TITLE,
    message: DAILY_REMINDER_MESSAGE,
  });

  await sendPushToUsers('all', {
    title: DAILY_REMINDER_TITLE,
    body: DAILY_REMINDER_MESSAGE,
    url: '/',
  });

  settings.lastDailyReminderDayKey = todayKey;
  await settings.save();

  return {
    sent: true,
    dayKey: todayKey,
  };
}
