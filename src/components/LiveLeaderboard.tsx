'use client';

import React, { useState } from 'react';
import {
  LuChevronDown,
  LuClock,
  LuCrown,
  LuFlame,
  LuGift,
  LuRefreshCw,
} from 'react-icons/lu';
import { Avatar } from './Avatar';
import { formatPoints, PRAYERS, type PrayerBreakdown } from '@/lib/prayers';
import { cn } from '@/lib/utils';

export interface LeaderboardMember {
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

interface LiveLeaderboardProps {
  scope: 'week' | 'all';
  onScopeChange: (scope: 'week' | 'all') => void;
  standings: LeaderboardMember[];
  currentUserId: string;
  weekRange: string;
  timeRemainingLabel: string;
  currentPrizeNote: string;
  totalGroupPrayers: number;
  refreshing: boolean;
  onRefresh: () => void;
}

export function LiveLeaderboard({
  scope,
  onScopeChange,
  standings,
  currentUserId,
  weekRange,
  timeRemainingLabel,
  currentPrizeNote,
  totalGroupPrayers,
  refreshing,
  onRefresh,
}: LiveLeaderboardProps) {
  const [expandedUserId, setExpandedUserId] = useState<string | null>(
    currentUserId
  );

  const toggleExpand = (userId: string) => {
    setExpandedUserId((prev) => (prev === userId ? null : userId));
  };

  const topThree = standings.slice(0, 3);

  const rankBadgeStyle = (rank: number) => {
    if (rank === 1)
      return 'bg-amber-400/20 text-amber-600 dark:text-amber-300 border-amber-400/40';
    if (rank === 2)
      return 'bg-slate-400/20 text-slate-600 dark:text-slate-300 border-slate-400/40';
    if (rank === 3)
      return 'bg-orange-400/20 text-orange-700 dark:text-orange-300 border-orange-400/40';
    return 'bg-[var(--surface-muted)] text-[var(--text-muted)] border-[var(--border)]';
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-6">
      {/* Header + Scope Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold text-[var(--text)]">
              جدول الترتيب اللايف
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              مباشر
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {scope === 'week'
              ? `${weekRange} • إجمالي قضاء الشلة: ${totalGroupPrayers} صلاة`
              : `الترتيب التراكمي منذ البداية • إجمالي الشلة: ${totalGroupPrayers} صلاة`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-1">
            <button
              type="button"
              onClick={() => onScopeChange('week')}
              className={cn(
                'rounded-xl px-3 py-1.5 text-xs font-bold transition',
                scope === 'week'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              )}
            >
              الأسبوع الحالي
            </button>
            <button
              type="button"
              onClick={() => onScopeChange('all')}
              className={cn(
                'rounded-xl px-3 py-1.5 text-xs font-bold transition',
                scope === 'all'
                  ? 'bg-[var(--surface)] text-[var(--primary)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              )}
            >
              الترتيب العام
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="تحديث الترتيب"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)] transition hover:text-[var(--primary)]"
          >
            <LuRefreshCw
              className={cn('h-4 w-4', refreshing && 'animate-spin')}
            />
          </button>
        </div>
      </div>

      {/* Prize & Countdown Strip */}
      {scope === 'week' && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--gold)]/30 bg-[var(--gold-soft)] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--text)]">
            <LuGift className="h-4 w-4 shrink-0 text-[var(--gold)]" />
            <span>جائزة الأسبوع: {currentPrizeNote || 'يتفق عليها الشباب'}</span>
          </div>
          <div className="flex items-center gap-1.5 font-bold text-[var(--text-muted)]">
            <LuClock className="h-3.5 w-3.5 text-[var(--gold)]" />
            <span>متبقي: {timeRemainingLabel}</span>
          </div>
        </div>
      )}

      {/* Top 3 Podium Cards */}
      {topThree.length > 0 && (
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {topThree.map((m) => (
            <button
              key={m.userId}
              type="button"
              onClick={() => toggleExpand(m.userId)}
              className={cn(
                'flex items-center justify-between rounded-2xl border p-3 text-right transition hover:shadow-sm',
                m.rank === 1
                  ? 'border-amber-400/40 bg-gradient-to-l from-amber-500/10 to-transparent'
                  : 'border-[var(--border)] bg-[var(--surface-muted)]/50',
                m.userId === currentUserId && 'ring-1 ring-[var(--primary)]/50'
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative">
                  <Avatar name={m.name} image={m.image} size="md" />
                  <span
                    className={cn(
                      'absolute -right-1 -bottom-1 flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-extrabold',
                      rankBadgeStyle(m.rank)
                    )}
                  >
                    {m.rank === 1 ? <LuCrown className="h-3 w-3" /> : m.rank}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[var(--text)]">
                    {m.name}
                    {m.userId === currentUserId && (
                      <span className="mr-1 text-[10px] font-bold text-[var(--primary)]">
                        (أنت)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {m.totalPrayers} صلاة مقضية
                  </p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-base font-extrabold text-[var(--primary)]">
                  {formatPoints(m.points)}
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">نقطة</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Full Detailed Standings List */}
      <div className="mt-4 divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)]">
        {standings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            لا يوجد أعضاء نشطون بعد
          </div>
        ) : (
          standings.map((member) => {
            const isExpanded = expandedUserId === member.userId;
            const isMe = member.userId === currentUserId;

            return (
              <div
                key={member.userId}
                className={cn(
                  'transition',
                  isMe && 'bg-[var(--primary-soft)]/35'
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(member.userId)}
                  className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-right transition hover:bg-[var(--surface-muted)]/60 sm:px-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border text-xs font-extrabold',
                        rankBadgeStyle(member.rank)
                      )}
                    >
                      {member.rank}
                    </span>
                    <Avatar name={member.name} image={member.image} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-[var(--text)]">
                          {member.name}
                        </span>
                        {isMe && (
                          <span className="rounded-md bg-[var(--primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            أنت
                          </span>
                        )}
                        {member.streak > 0 && (
                          <span
                            title={`استمرارية ${member.streak} يوم`}
                            className="inline-flex items-center gap-0.5 rounded-full bg-orange-500/12 px-1.5 py-0.5 text-[10px] font-bold text-orange-600 dark:text-orange-300"
                          >
                            <LuFlame className="h-3 w-3" />
                            {member.streak}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        قضى {member.totalPrayers} صلاة فائتة
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left">
                      <span className="text-sm font-extrabold text-[var(--primary)] sm:text-base">
                        {formatPoints(member.points)}
                      </span>
                      <span className="mr-1 text-[11px] text-[var(--text-muted)]">
                        نقطة
                      </span>
                    </div>
                    <LuChevronDown
                      className={cn(
                        'h-4 w-4 text-[var(--text-muted)] transition-transform',
                        isExpanded && 'rotate-180'
                      )}
                    />
                  </div>
                </button>

                {/* Detailed Breakdown per Prayer */}
                {isExpanded && (
                  <div className="border-t border-[var(--border)]/70 bg-[var(--surface-muted)]/55 px-4 py-3">
                    <p className="mb-2 text-[11px] font-bold text-[var(--text-muted)]">
                      تفصيل الصلوات الفائتة التي قضاها {member.name}:
                    </p>
                    <div className="grid grid-cols-5 gap-1.5 text-center">
                      {PRAYERS.map((p) => (
                        <div
                          key={p.type}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-1.5 py-2"
                        >
                          <p className="text-[11px] font-bold text-[var(--text-muted)]">
                            {p.label}
                          </p>
                          <p className="mt-0.5 text-sm font-extrabold text-[var(--text)]">
                            {member.breakdown[p.type]}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
