export type PrayerType = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerMeta {
  type: PrayerType;
  label: string;
  rakaat: number;
  points: number;
  shortDesc: string;
  accentClass: string;
}

export const PRAYERS: PrayerMeta[] = [
  {
    type: 'fajr',
    label: 'الفجر',
    rakaat: 2,
    points: 1,
    shortDesc: 'ركعتان قضاء',
    accentClass: 'from-sky-500/15 to-teal-500/10 border-sky-500/30 text-sky-700 dark:text-sky-300',
  },
  {
    type: 'dhuhr',
    label: 'الظهر',
    rakaat: 4,
    points: 2,
    shortDesc: '4 ركعات قضاء',
    accentClass: 'from-amber-500/15 to-yellow-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300',
  },
  {
    type: 'asr',
    label: 'العصر',
    rakaat: 4,
    points: 2,
    shortDesc: '4 ركعات قضاء',
    accentClass: 'from-orange-500/15 to-amber-500/10 border-orange-500/30 text-orange-700 dark:text-orange-300',
  },
  {
    type: 'maghrib',
    label: 'المغرب',
    rakaat: 3,
    points: 1.5,
    shortDesc: '3 ركعات قضاء',
    accentClass: 'from-rose-500/15 to-amber-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300',
  },
  {
    type: 'isha',
    label: 'العشاء',
    rakaat: 4,
    points: 2,
    shortDesc: '4 ركعات قضاء',
    accentClass: 'from-indigo-500/15 to-emerald-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
  },
];

export const PRAYER_MAP: Record<PrayerType, PrayerMeta> = PRAYERS.reduce(
  (acc, item) => {
    acc[item.type] = item;
    return acc;
  },
  {} as Record<PrayerType, PrayerMeta>
);

export const PRAYER_TYPES: PrayerType[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export const FULL_DAY_POINTS = 8.5;
export const CONGREGATION_BONUS = 0.5;
export const FULL_DAY_CONGREGATION_POINTS = 11;

export function getPrayerPoints(
  prayerType: PrayerType,
  isCongregation = false
): number {
  return roundPoints(
    PRAYER_MAP[prayerType].points + (isCongregation ? CONGREGATION_BONUS : 0)
  );
}

export function isValidPrayerType(value: unknown): value is PrayerType {
  return typeof value === 'string' && PRAYER_TYPES.includes(value as PrayerType);
}

/**
 * Round points cleanly to 1 decimal place to avoid IEEE-754 artifacts with 1.5.
 */
export function roundPoints(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function formatPoints(value: number): string {
  const rounded = roundPoints(value);
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export interface PrayerBreakdown {
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

export function emptyBreakdown(): PrayerBreakdown {
  return { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 };
}
