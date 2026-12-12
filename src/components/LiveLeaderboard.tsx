'use client';

import React, { useState } from 'react';
import {
  LuChevronDown,
  LuClock,
  LuCrown,
  LuEyeOff,
  LuFlame,
  LuGift,
  LuLock,
  LuRefreshCw,
} from 'react-icons/lu';
import { Avatar } from './Avatar';
import { formatPoints, PRAYERS, type PrayerBreakdown } from '@/lib/prayers';
import { cn } from '@/lib/utils';

export interface LeaderboardMember {
  rank: number | null;
  userId: string;
  name: string;
  image?: string;
  role: 'member' | 'admin';
  points: number | null;
  totalPrayers: number | null;
  breakdown: PrayerBreakdown | null;
  streak: number;
  hasActivity?: boolean;
  isHiddenStats?: boolean;
  monthlyTitle?: string | null;
}

interface LiveLeaderboardProps {
  scope: 'week' | 'all';
  onScopeChange: (scope: 'week' | 'all') => void;
  standings: LeaderboardMember[];
  currentUserId: string;
  weekRange: string;
  timeRemainingLabel: string;
  currentPrizeNote: string;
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
  refreshing,
  onRefresh,
}: LiveLeaderboardProps) {
  const [expandedUserId, setExpandedUserId] = useState<string | null>(
    currentUserId
  );

  const toggleExpand = (userId: string, isHiddenStats?: boolean) => {
    if (isHiddenStats) return;
    setExpandedUserId((prev) => (prev === userId ? null : userId));
  };

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm sm:p-6">
      {/* Header + Scope Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-extrabold text-[var(--text)]">
              المشاركون في التحدي
            </h2>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              مباشر
            </span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {scope === 'week'
              ? `${weekRange} • النتيجة النهائية تظهر تلقائياً في صفحة الأبطال بعد انتهاء الأسبوع`
              : 'الإحصائيات التفصيلية لباقي الأعضاء تظهر في أرشيف الأسابيع المنتهية فقط'}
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
              رصيدك العام
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            aria-label="تحديث القائمة"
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
            <span>إعلان النتيجة بعد: {timeRemainingLabel}</span>
          </div>
        </div>
      )}

      {/* Privacy Notice Banner */}
      <div className="mt-3 flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
        <LuEyeOff className="h-4 w-4 shrink-0 text-[var(--primary)]" />
        <span>
          نقاط وصلوات الآخرين مخفية طوال الأسبوع لإخلاص النية، وتظهر نتيجة الأسبوع كاملة للجميع ليلة الجمعة في صفحة{' '}
          <strong className="text-[var(--text)]">الأبطال</strong>.
        </span>
      </div>

      {/* Members List */}
      <div className="mt-4 divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)]">
        {standings.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            لا يوجد أعضاء نشطون بعد
          </div>
        ) : (
          standings.map((member) => {
            const isMe = member.userId === currentUserId;
            const isHidden = Boolean(member.isHiddenStats) || !isMe;
            const isExpanded = !isHidden && expandedUserId === member.userId;

            return (
              <div
                key={member.userId}
                className={cn(
                  'transition',
                  isMe && 'bg-[var(--primary-soft)]/35'
                )}
              >
                <div
                  onClick={() => toggleExpand(member.userId, isHidden)}
                  role={isHidden ? undefined : 'button'}
                  tabIndex={isHidden ? undefined : 0}
                  onKeyDown={(e) => {
                    if (!isHidden && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      toggleExpand(member.userId, isHidden);
                    }
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 px-3.5 py-3 text-right sm:px-4',
                    !isHidden &&
                      'cursor-pointer transition hover:bg-[var(--surface-muted)]/60'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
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
                        {member.monthlyTitle && (
                          <span
                            title={member.monthlyTitle}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--gold)]/35 bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--gold)]"
                          >
                            <LuCrown className="h-3 w-3" />
                            <span>بطل الشهر</span>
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
                        {!isHidden && member.totalPrayers !== null
                          ? `قضيت ${member.totalPrayers} صلاة فائتة`
                          : member.hasActivity
                            ? 'يشارك في قضاء الفوائت'
                            : 'في انتظار أول تسجيل'}
                      </p>
                    </div>
                  </div>

                  {!isHidden && member.points !== null ? (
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
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)]">
                      <LuLock className="h-3 w-3" />
                      <span>مخفي</span>
                    </span>
                  )}
                </div>

                {/* Detailed Breakdown for Current User Only */}
                {isExpanded && member.breakdown && (
                  <div className="border-t border-[var(--border)]/70 bg-[var(--surface-muted)]/55 px-4 py-3">
                    <p className="mb-2 text-[11px] font-bold text-[var(--text-muted)]">
                      تفصيل الصلوات الفائتة التي قضيتها:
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
                            {member.breakdown![p.type]}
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
