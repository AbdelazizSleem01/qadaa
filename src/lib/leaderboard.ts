import mongoose from 'mongoose';
import { User } from '@/models/User';
import { PrayerLog } from '@/models/PrayerLog';
import { WeekArchive } from '@/models/WeekArchive';
import { MonthArchive } from '@/models/MonthArchive';
import { getOrCreateSettings } from '@/models/AppSettings';
import { Notification } from '@/models/Notification';
import {
  emptyBreakdown,
  roundPoints,
  type PrayerBreakdown,
} from '@/lib/prayers';
import {
  calculateStreak,
  getCairoMonthKey,
  getCurrentWeekKey,
  getMonthArabicLabel,
  getWeekBounds,
  getWeekRangeArabic,
} from '@/lib/week';
import { sendPushToUsers } from '@/lib/push';

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  image?: string;
  role: 'member' | 'admin';
  points: number;
  totalPrayers: number;
  breakdown: PrayerBreakdown;
  streak: number;
}

interface AggRow {
  _id: mongoose.Types.ObjectId;
  points: number;
  totalPrayers: number;
  fajr: number;
  dhuhr: number;
  asr: number;
  maghrib: number;
  isha: number;
}

interface StreakRow {
  _id: mongoose.Types.ObjectId;
  dayKeys: string[];
}

export async function buildLeaderboard(
  mode: 'week' | 'all',
  targetWeekKey?: string
): Promise<LeaderboardEntry[]> {
  const weekKey = targetWeekKey || getCurrentWeekKey();
  const matchStage = mode === 'week' ? { weekKey } : {};

  const [users, aggRows, streakRows] = await Promise.all([
    User.find({
      isActive: true,
      inviteVerified: true,
      hiddenFromLeaderboard: { $ne: true },
    })
      .select('_id name image role')
      .lean(),
    PrayerLog.aggregate<AggRow>([
      { $match: matchStage },
      {
        $group: {
          _id: '$userId',
          points: { $sum: '$points' },
          totalPrayers: { $sum: 1 },
          fajr: {
            $sum: { $cond: [{ $eq: ['$prayerType', 'fajr'] }, 1, 0] },
          },
          dhuhr: {
            $sum: { $cond: [{ $eq: ['$prayerType', 'dhuhr'] }, 1, 0] },
          },
          asr: {
            $sum: { $cond: [{ $eq: ['$prayerType', 'asr'] }, 1, 0] },
          },
          maghrib: {
            $sum: { $cond: [{ $eq: ['$prayerType', 'maghrib'] }, 1, 0] },
          },
          isha: {
            $sum: { $cond: [{ $eq: ['$prayerType', 'isha'] }, 1, 0] },
          },
        },
      },
    ]),
    PrayerLog.aggregate<StreakRow>([
      {
        $group: {
          _id: '$userId',
          dayKeys: { $addToSet: '$dayKey' },
        },
      },
    ]),
  ]);

  const aggMap = new Map<string, AggRow>();
  for (const row of aggRows) {
    aggMap.set(row._id.toString(), row);
  }

  const streakMap = new Map<string, number>();
  for (const row of streakRows) {
    streakMap.set(row._id.toString(), calculateStreak(row.dayKeys));
  }

  const entries: Omit<LeaderboardEntry, 'rank'>[] = users.map((u) => {
    const uid = u._id.toString();
    const row = aggMap.get(uid);
    const breakdown: PrayerBreakdown = row
      ? {
          fajr: row.fajr,
          dhuhr: row.dhuhr,
          asr: row.asr,
          maghrib: row.maghrib,
          isha: row.isha,
        }
      : emptyBreakdown();

    return {
      userId: uid,
      name: u.name,
      image: u.image,
      role: u.role,
      points: row ? roundPoints(row.points) : 0,
      totalPrayers: row ? row.totalPrayers : 0,
      breakdown,
      streak: streakMap.get(uid) ?? 0,
    };
  });

  entries.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.totalPrayers !== a.totalPrayers) return b.totalPrayers - a.totalPrayers;
    return a.name.localeCompare(b.name, 'ar');
  });

  return entries.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

let lastArchiveCheckAt = 0;
let lastArchiveWeekKey = '';
const ARCHIVE_CHECK_TTL_MS = 5 * 60 * 1000;

/**
 * Automatically finalize and archive any past weeks (weekKey < currentWeekKey)
 * that have PrayerLog entries and are not yet archived in WeekArchive.
 */
export async function autoArchivePastWeeks(force = false): Promise<void> {
  const currentWeekKey = getCurrentWeekKey();
  const now = Date.now();
  if (
    !force &&
    lastArchiveWeekKey === currentWeekKey &&
    now - lastArchiveCheckAt < ARCHIVE_CHECK_TTL_MS
  ) {
    return;
  }

  lastArchiveWeekKey = currentWeekKey;
  lastArchiveCheckAt = now;

  const distinctWeekKeys = await PrayerLog.distinct('weekKey', {
    weekKey: { $lt: currentWeekKey },
  });

  if (!distinctWeekKeys.length) return;

  const existingArchives = await WeekArchive.find({
    weekKey: { $in: distinctWeekKeys },
  })
    .select('weekKey')
    .lean();

  const archivedSet = new Set(existingArchives.map((a) => a.weekKey));
  const pendingWeeks = distinctWeekKeys
    .filter((wk) => !archivedSet.has(wk))
    .sort();

  if (!pendingWeeks.length) return;

  const settings = await getOrCreateSettings();

  for (const weekKey of pendingWeeks) {
    const standings = await buildLeaderboard('week', weekKey);
    const activeStandings = standings.filter((s) => s.totalPrayers > 0);
    if (!activeStandings.length) continue;

    const winner = activeStandings[0];
    const { startDate, endDate } = getWeekBounds(weekKey);

    try {
      await WeekArchive.create({
        weekKey,
        startDate,
        endDate,
        winnerUserId: new mongoose.Types.ObjectId(winner.userId),
        winnerName: winner.name,
        winnerPoints: winner.points,
        winnerPrayersCount: winner.totalPrayers,
        prizeNote: settings.currentPrizeNote || 'جائزة بطل الأسبوع',
        standings: activeStandings.map((s) => ({
          userId: new mongoose.Types.ObjectId(s.userId),
          name: s.name,
          image: s.image,
          points: s.points,
          totalPrayers: s.totalPrayers,
          breakdown: s.breakdown,
        })),
        finalizedAt: new Date(),
      });

      const winnerTitle = `بطل الأسبوع: ${winner.name}`;
      const winnerMessage = `مبارك لـ ${winner.name} فوزه بأسبوع (${getWeekRangeArabic(weekKey)}) برصيد ${winner.points} نقطة (${winner.totalPrayers} صلاة مقضية)!`;

      await Notification.create({
        userId: null,
        type: 'winner',
        title: winnerTitle,
        message: winnerMessage,
      });

      await sendPushToUsers('all', {
        title: winnerTitle,
        body: winnerMessage,
        url: '/champions',
      });
    } catch (err: unknown) {
      const mongoErr = err as { code?: number };
      if (mongoErr?.code !== 11000) {
        console.error('Archive week error:', weekKey, err);
      }
    }
  }
}

let lastMonthArchiveCheckAt = 0;
let lastArchiveMonthKey = '';
const MONTH_ARCHIVE_TTL_MS = 10 * 60 * 1000;

/**
 * Automatically finalize past completed months (monthKey < currentMonthKey).
 * Winner is the active, non-hidden member with the highest number of made-up prayers in that month.
 */
export async function autoArchivePastMonths(force = false): Promise<void> {
  const currentMonthKey = getCairoMonthKey();
  const now = Date.now();
  if (
    !force &&
    lastArchiveMonthKey === currentMonthKey &&
    now - lastMonthArchiveCheckAt < MONTH_ARCHIVE_TTL_MS
  ) {
    return;
  }

  lastArchiveMonthKey = currentMonthKey;
  lastMonthArchiveCheckAt = now;

  const monthRows = await PrayerLog.aggregate<{ _id: string }>([
    {
      $project: {
        monthKey: { $substrCP: ['$dayKey', 0, 7] },
      },
    },
    { $match: { monthKey: { $lt: currentMonthKey } } },
    { $group: { _id: '$monthKey' } },
    { $sort: { _id: 1 } },
  ]);

  const distinctMonths = monthRows.map((r) => r._id).filter(Boolean);
  if (!distinctMonths.length) return;

  const existing = await MonthArchive.find({
    monthKey: { $in: distinctMonths },
  })
    .select('monthKey')
    .lean();

  const archivedSet = new Set(existing.map((a) => a.monthKey));
  const pendingMonths = distinctMonths.filter((m) => !archivedSet.has(m));
  if (!pendingMonths.length) return;

  const activeUsers = await User.find({
    isActive: true,
    inviteVerified: true,
    hiddenFromLeaderboard: { $ne: true },
  })
    .select('_id name image')
    .lean();

  const userMap = new Map(activeUsers.map((u) => [u._id.toString(), u]));

  for (const monthKey of pendingMonths) {
    const agg = await PrayerLog.aggregate<{
      _id: mongoose.Types.ObjectId;
      totalPrayers: number;
      points: number;
    }>([
      { $match: { dayKey: { $regex: `^${monthKey}-` } } },
      {
        $group: {
          _id: '$userId',
          totalPrayers: { $sum: 1 },
          points: { $sum: '$points' },
        },
      },
    ]);

    const candidates = agg
      .map((row) => {
        const u = userMap.get(row._id.toString());
        if (!u) return null;
        return {
          userId: u._id,
          name: u.name,
          image: u.image,
          totalPrayers: row.totalPrayers,
          points: roundPoints(row.points),
        };
      })
      .filter((c): c is NonNullable<typeof c> => Boolean(c));

    if (!candidates.length) continue;

    candidates.sort((a, b) => {
      if (b.totalPrayers !== a.totalPrayers) {
        return b.totalPrayers - a.totalPrayers;
      }
      if (b.points !== a.points) return b.points - a.points;
      return a.name.localeCompare(b.name, 'ar');
    });

    const winner = candidates[0];
    const monthLabel = getMonthArabicLabel(monthKey);

    try {
      await MonthArchive.create({
        monthKey,
        title: 'بطل الشهر',
        winnerUserId: winner.userId,
        winnerName: winner.name,
        winnerImage: winner.image,
        winnerPrayersCount: winner.totalPrayers,
        winnerPoints: winner.points,
        finalizedAt: new Date(),
      });

      const title = `لقب الشهر (${monthLabel}): ${winner.name}`;
      const message = `مبارك لـ ${winner.name} حصوله على لقب بطل شهر ${monthLabel} كأكثر من قضى صلوات فائتة (${winner.totalPrayers} صلاة)!`;

      await Notification.create({
        userId: null,
        type: 'winner',
        title,
        message,
      });

      await sendPushToUsers('all', {
        title,
        body: message,
        url: '/champions',
      });
    } catch (err: unknown) {
      const mongoErr = err as { code?: number };
      if (mongoErr?.code !== 11000) {
        console.error('Archive month error:', monthKey, err);
      }
    }
  }
}

export async function getCurrentMonthlyTitleHolder(): Promise<{
  userId: string;
  name: string;
  monthLabel: string;
  title: string;
} | null> {
  await autoArchivePastMonths();
  const latest = await MonthArchive.findOne().sort({ monthKey: -1 }).lean();
  if (!latest || !latest.winnerUserId) return null;
  return {
    userId: latest.winnerUserId.toString(),
    name: latest.winnerName,
    monthLabel: getMonthArabicLabel(latest.monthKey),
    title: latest.title || 'بطل الشهر',
  };
}
