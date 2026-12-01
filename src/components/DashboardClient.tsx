'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LuAward, LuFlame, LuLayers, LuSparkles } from 'react-icons/lu';
import { QuickLogPanel, type RecentPrayerLog } from './QuickLogPanel';
import {
  LiveLeaderboard,
  type LeaderboardMember,
} from './LiveLeaderboard';
import { formatPoints } from '@/lib/prayers';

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

  const loadPrayers = useCallback(async () => {
    const res = await fetch('/api/prayers', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    setRecentLogs(data.recentLogs ?? []);
    if (data.stats) setStats(data.stats);
  }, []);

  const loadLeaderboard = useCallback(
    async (targetScope: 'week' | 'all' = scope, silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const res = await fetch(`/api/leaderboard?scope=${targetScope}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        setLeaderboard(data);
      } finally {
        if (!silent) setRefreshing(false);
      }
    },
    [scope]
  );

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadPrayers(), loadLeaderboard(scope, true)]);
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, [loadLeaderboard, loadPrayers, scope]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Live polling every 8s while tab is visible
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadLeaderboard(scope, true);
      }
    }, 8000);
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
            <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
              {loading ? '...' : formatPoints(stats.weekPoints)}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuAward className="h-4 w-4 text-[var(--gold)]" />
              <span>ترتيبك اللايف</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
              {myStanding ? `#${myStanding.rank}` : '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuFlame className="h-4 w-4 text-orange-500" />
              <span>أيام متتالية</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
              {loading ? '...' : `${stats.streak} يوم`}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <LuLayers className="h-4 w-4 text-emerald-500" />
              <span>إجمالي ما قضيت</span>
            </div>
            <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
              {loading ? '...' : `${stats.allPrayers} صلاة`}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Log Panel */}
      <QuickLogPanel
        recentLogs={recentLogs}
        todayPrayers={stats.todayPrayers}
        todayPoints={stats.todayPoints}
        onLogged={refreshAll}
      />

      {/* Live Leaderboard */}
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
    </div>
  );
}
