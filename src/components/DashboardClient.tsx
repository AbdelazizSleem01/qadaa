'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LuAward, LuFlame, LuLayers, LuSparkles } from 'react-icons/lu';
import { QuickLogPanel, type RecentPrayerLog } from './QuickLogPanel';
import {
  LiveLeaderboard,
  type LeaderboardMember,
} from './LiveLeaderboard';
import { formatPoints } from '@/lib/prayers';
import {
  invalidateClientCachePrefix,
  readClientCache,
  writeClientCache,
} from '@/lib/clientCache';

interface DashboardClientProps {
  userId: string;
  userName: string;
}

interface PersonalStats {
  weekPoints: number;
  weekPrayers: number;
  todayPoints: number;
  todayPrayers: number;
  allPoints: number;
  allPrayers: number;
  streak: number;
  personalGoalDays: number;
}

interface LeaderboardPayload {
  scope: 'week' | 'all';
  weekKey: string;
  weekRange: string;
  timeRemaining: { label: string };
  groupName: string;
  currentPrizeNote: string;
  totalGroupPrayers: number;
  standings: LeaderboardMember[];
}

export function DashboardClient({ userId, userName }: DashboardClientProps) {
  const [scope, setScope] = useState<'week' | 'all'>('week');
  const [recentLogs, setRecentLogs] = useState<RecentPrayerLog[]>([]);
  const [stats, setStats] = useState<PersonalStats>({
    weekPoints: 0,
    weekPrayers: 0,
    todayPoints: 0,
    todayPrayers: 0,
    allPoints: 0,
    allPrayers: 0,
    streak: 0,
    personalGoalDays: 0,
  });
  const [leaderboard, setLeaderboard] = useState<LeaderboardPayload>({
    scope: 'week',
    weekKey: '',
    weekRange: 'الأسبوع الحالي',
    timeRemaining: { label: '...' },
    groupName: 'شلة قضاء الفوائت',
    currentPrizeNote: '',
    totalGroupPrayers: 0,
    standings: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadPrayers = useCallback(async () => {
    const res = await fetch('/api/prayers', { cache: 'no-store' });
    if (!res.ok) throw new Error('prayers_fetch_failed');
    const data = await res.json();
    const nextLogs = data.recentLogs ?? [];
    setRecentLogs(nextLogs);
    if (data.stats) setStats(data.stats);
    writeClientCache(`prayers:${userId}`, {
      recentLogs: nextLogs,
      stats: data.stats,
    });
  }, [userId]);

  const loadLeaderboard = useCallback(
    async (targetScope: 'week' | 'all' = scope, silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(`/api/leaderboard?scope=${targetScope}`, {
          cache: 'no-store',
        });
        if (!res.ok) throw new Error('leaderboard_fetch_failed');
        const data = await res.json();
        setLeaderboard(data);
        setLoadError(false);
        writeClientCache(`leaderboard:${userId}:${targetScope}`, data);
      } catch {
        if (!silent) setLoadError(true);
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [scope, userId]
  );

  const refreshAll = useCallback(
    async (bustCache = false) => {
      if (bustCache) {
        invalidateClientCachePrefix(`prayers:${userId}`);
        invalidateClientCachePrefix(`leaderboard:${userId}`);
      }
      setRefreshing(true);
      setLoadError(false);
      try {
        await Promise.all([loadPrayers(), loadLeaderboard(scope, true)]);
      } catch {
        setLoadError(true);
      } finally {
        setRefreshing(false);
        setLoading(false);
      }
    },
    [loadLeaderboard, loadPrayers, scope, userId]
  );

  useEffect(() => {
    const cachedPrayers = readClientCache<{
      recentLogs: RecentPrayerLog[];
      stats: PersonalStats;
    }>(`prayers:${userId}`, 5 * 60 * 1000);
    const cachedLeaderboard = readClientCache<LeaderboardPayload>(
      `leaderboard:${userId}:${scope}`,
      5 * 60 * 1000
    );

    if (cachedPrayers) {
      setRecentLogs(cachedPrayers.recentLogs);
      if (cachedPrayers.stats) setStats(cachedPrayers.stats);
    }
    if (cachedLeaderboard) {
      setLeaderboard(cachedLeaderboard);
    }
    if (cachedPrayers && cachedLeaderboard) {
      setLoading(false);
    }

    refreshAll(false);
  }, [refreshAll, scope, userId]);

  // Live polling every 15s while tab is visible
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadLeaderboard(scope, true);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [loadLeaderboard, scope]);

  const handleScopeChange = (nextScope: 'week' | 'all') => {
    setScope(nextScope);
    loadLeaderboard(nextScope);
  };

  const myStanding = leaderboard.standings.find((s) => s.userId === userId);

  return (
    <div className="space-y-5">
      {/* Welcome & KPI Strip */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[var(--primary)]">
              أهلاً بك يا {userName}
            </p>
            <h1 className="mt-0.5 text-xl font-extrabold text-[var(--text)]">
              {leaderboard.groupName}
            </h1>
          </div>
          <p className="rounded-xl bg-[var(--surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)]">
            أسبوع المسابقة: السبت 12 ص — الجمعة 11:59 م
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuSparkles className="h-4 w-4 text-[var(--primary)]" />
              <span>نقاطك الأسبوعية</span>
            </div>
            {loading ? (
              <span className="mt-2 block h-6 w-14 animate-pulse rounded-lg bg-[var(--border)]/70" />
            ) : (
              <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
                {formatPoints(stats.weekPoints)}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuAward className="h-4 w-4 text-[var(--gold)]" />
              <span>ترتيبك اللايف</span>
            </div>
            {loading ? (
              <span className="mt-2 block h-6 w-12 animate-pulse rounded-lg bg-[var(--border)]/70" />
            ) : (
              <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
                {myStanding ? `#${myStanding.rank}` : '—'}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuFlame className="h-4 w-4 text-orange-500" />
              <span>أيام متتالية</span>
            </div>
            {loading ? (
              <span className="mt-2 block h-6 w-16 animate-pulse rounded-lg bg-[var(--border)]/70" />
            ) : (
              <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
                {`${stats.streak} يوم`}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuLayers className="h-4 w-4 text-emerald-500" />
              <span>إجمالي ما قضيت</span>
            </div>
            {loading ? (
              <span className="mt-2 block h-6 w-16 animate-pulse rounded-lg bg-[var(--border)]/70" />
            ) : (
              <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
                {`${stats.allPrayers} صلاة`}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Quick Log Panel */}
      <QuickLogPanel
        recentLogs={recentLogs}
        todayPrayers={stats.todayPrayers}
        todayPoints={stats.todayPoints}
        onLogged={() => refreshAll(true)}
      />

      {loadError && leaderboard.standings.length === 0 ? (
        <div className="rounded-3xl border border-rose-500/30 bg-[var(--surface)] p-6 text-center">
          <p className="text-sm font-bold text-[var(--text)]">
            تعذر تحميل جدول الترتيب حالياً
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            تحقق من اتصالك بالإنترنت وحاول مرة أخرى.
          </p>
          <button
            type="button"
            onClick={() => refreshAll(true)}
            className="mt-3 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)]"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="h-6 w-40 animate-pulse rounded-xl bg-[var(--surface-muted)]" />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-2xl bg-[var(--surface-muted)]"
              />
            ))}
          </div>
          <div className="h-44 animate-pulse rounded-2xl bg-[var(--surface-muted)]" />
        </div>
      ) : (
        <LiveLeaderboard
          scope={scope}
          onScopeChange={handleScopeChange}
          standings={leaderboard.standings}
          currentUserId={userId}
          weekRange={leaderboard.weekRange}
          timeRemainingLabel={leaderboard.timeRemaining?.label || '...'}
          currentPrizeNote={leaderboard.currentPrizeNote}
          totalGroupPrayers={leaderboard.totalGroupPrayers}
          refreshing={refreshing}
          onRefresh={() => loadLeaderboard(scope)}
        />
      )}
    </div>
  );
}
