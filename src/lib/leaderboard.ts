import mongoose from 'mongoose';
import { User } from '@/models/User';
import { PrayerLog } from '@/models/PrayerLog';
import { WeekArchive } from '@/models/WeekArchive';
import { getOrCreateSettings } from '@/models/AppSettings';
import { Notification } from '@/models/Notification';
import {
  emptyBreakdown,
  roundPoints,
  type PrayerBreakdown,
} from '@/lib/prayers';
import {
  calculateStreak,
  getCurrentWeekKey,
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
