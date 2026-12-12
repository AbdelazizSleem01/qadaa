export const CAIRO_TIMEZONE = 'Africa/Cairo';

export interface CairoDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 = Saturday, 1 = Sunday, ..., 6 = Friday */
  weekDayOffsetFromSat: number;
  dayKey: string;
}

const WEEKDAY_TO_SAT_OFFSET: Record<string, number> = {
  Sat: 0,
  Sun: 1,
  Mon: 2,
  Tue: 3,
  Wed: 4,
  Thu: 5,
  Fri: 6,
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function parseYmd(ymd: string): { year: number; month: number; day: number } {
  const [y, m, d] = ymd.split('-').map(Number);
  return { year: y, month: m, day: d };
}

function addDaysYmd(ymd: string, deltaDays: number): string {
  const { year, month, day } = parseYmd(ymd);
  const utcDate = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatYmd(
    utcDate.getUTCFullYear(),
    utcDate.getUTCMonth() + 1,
    utcDate.getUTCDate()
  );
}

/**
 * Extract wall-clock date/time components in Africa/Cairo timezone.
 */
export function getCairoParts(date: Date = new Date()): CairoDateParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CAIRO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    weekday: 'short',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const rawHour = Number(map.hour);
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute);
  const second = Number(map.second);
  const weekDayOffsetFromSat = WEEKDAY_TO_SAT_OFFSET[map.weekday] ?? 0;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekDayOffsetFromSat,
    dayKey: formatYmd(year, month, day),
  };
}

export function getCairoDayKey(date: Date = new Date()): string {
  return getCairoParts(date).dayKey;
}

/**
 * Returns YYYY-MM-DD of the Saturday starting the week that contains `date` in Africa/Cairo.
 * Week runs Saturday 00:00:00 to Friday 23:59:59 Cairo time.
 */
export function getCurrentWeekKey(date: Date = new Date()): string {
  const parts = getCairoParts(date);
  return addDaysYmd(parts.dayKey, -parts.weekDayOffsetFromSat);
}

/**
 * Convert a Cairo wall-clock date/time to an approximate UTC Date accurately (handles DST).
 */
function cairoWallClockToDate(ymd: string, hour: number, minute: number, second: number): Date {
  const { year, month, day } = parseYmd(ymd);
  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  const guessParts = getCairoParts(new Date(guessUtcMs));
  const actualGuessWallMs = Date.UTC(
    guessParts.year,
    guessParts.month - 1,
    guessParts.day,
    guessParts.hour,
    guessParts.minute,
    guessParts.second
  );
  const offsetMs = actualGuessWallMs - guessUtcMs;
  return new Date(guessUtcMs - offsetMs);
}

export function getWeekBounds(weekKey: string): {
  startDate: Date;
  endDate: Date;
  endDayKey: string;
} {
  const endDayKey = addDaysYmd(weekKey, 6);
  const startDate = cairoWallClockToDate(weekKey, 0, 0, 0);
  const endDate = cairoWallClockToDate(endDayKey, 23, 59, 59);
  return { startDate, endDate, endDayKey };
}

export function getWeekRangeArabic(weekKey: string): string {
  const { startDate, endDate } = getWeekBounds(weekKey);
  const fmt = new Intl.DateTimeFormat('ar-EG', {
    timeZone: CAIRO_TIMEZONE,
    day: 'numeric',
    month: 'short',
  });
  return `السبت ${fmt.format(startDate)} — الجمعة ${fmt.format(endDate)}`;
}

export function getTimeRemainingInWeek(now: Date = new Date()): {
  days: number;
  hours: number;
  minutes: number;
  label: string;
} {
  const weekKey = getCurrentWeekKey(now);
  const { endDate } = getWeekBounds(weekKey);
  const diffMs = Math.max(0, endDate.getTime() - now.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'يوم' : days === 2 ? 'يومان' : days <= 10 ? 'أيام' : 'يوم'}`);
  if (hours > 0) parts.push(`${hours} س`);
  if (days === 0) parts.push(`${minutes} د`);

  return {
    days,
    hours,
    minutes,
    label: parts.length > 0 ? parts.join(' و ') : 'أقل من دقيقة',
  };
}

/**
 * Calculate consecutive day streak ending today or yesterday in Africa/Cairo.
 */
export function calculateStreak(dayKeys: string[], now: Date = new Date()): number {
  if (!dayKeys.length) return 0;

  const uniqueDays = new Set(dayKeys);
  const todayKey = getCairoDayKey(now);
  const yesterdayKey = addDaysYmd(todayKey, -1);

  let cursor = uniqueDays.has(todayKey)
    ? todayKey
    : uniqueDays.has(yesterdayKey)
      ? yesterdayKey
      : '';

  if (!cursor) return 0;

  let streak = 0;
  while (uniqueDays.has(cursor)) {
    streak += 1;
    cursor = addDaysYmd(cursor, -1);
  }
  return streak;
}

export function getCairoMonthKey(date: Date = new Date()): string {
  const parts = getCairoParts(date);
  return `${parts.year}-${pad2(parts.month)}`;
}

export function getMonthArabicLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  const utcDate = new Date(Date.UTC(year, month - 1, 15));
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: CAIRO_TIMEZONE,
    month: 'long',
    year: 'numeric',
  }).format(utcDate);
}
