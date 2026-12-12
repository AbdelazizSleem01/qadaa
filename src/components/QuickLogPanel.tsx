'use client';

import React, { useState } from 'react';
import {
  LuCalendarCheck2,
  LuChevronDown,
  LuCloudSun,
  LuHistory,
  LuMoonStar,
  LuPlus,
  LuSun,
  LuSunrise,
  LuSunset,
  LuTrash2,
  LuUser,
  LuUsers,
} from 'react-icons/lu';
import {
  CONGREGATION_BONUS,
  formatPoints,
  FULL_DAY_CONGREGATION_POINTS,
  FULL_DAY_POINTS,
  getPrayerPoints,
  PRAYER_MAP,
  PRAYERS,
  type PrayerType,
} from '@/lib/prayers';
import { useToast } from './NotificationProvider';
import { cn, formatRelativeArabic } from '@/lib/utils';

export interface RecentPrayerLog {
  id: string;
  prayerType: PrayerType;
  points: number;
  isCongregation?: boolean;
  dayKey: string;
  weekKey: string;
  createdAt: string;
}

interface QuickLogPanelProps {
  recentLogs: RecentPrayerLog[];
  todayPrayers: number;
  todayPoints: number;
  onLogged: () => Promise<void> | void;
}

const PRAYER_ICONS: Record<PrayerType, React.ComponentType<{ className?: string }>> = {
  fajr: LuSunrise,
  dhuhr: LuSun,
  asr: LuCloudSun,
  maghrib: LuSunset,
  isha: LuMoonStar,
};

export function QuickLogPanel({
  recentLogs,
  todayPrayers,
  todayPoints,
  onLogged,
}: QuickLogPanelProps) {
  const toast = useToast();
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [isCongregation, setIsCongregation] = useState(false);
  const [confirmFullDay, setConfirmFullDay] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const undoLogs = async (ids: string[]) => {
    const res = await fetch('/api/prayers', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    if (res.ok) {
      toast.info('تم التراجع', 'تم حذف التسجيل وتحديث الترتيب.');
      await onLogged();
    } else {
      toast.error('تعذر التراجع', 'حاول مرة أخرى.');
    }
  };

  const handleLogSingle = async (prayerType: PrayerType) => {
    if (submitting) return;
    setSubmitting(prayerType);
    const meta = PRAYER_MAP[prayerType];
    const earnedPoints = getPrayerPoints(prayerType, isCongregation);

    try {
      const res = await fetch('/api/prayers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'single', prayerType, isCongregation }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر التسجيل', data.error || 'حدث خطأ غير متوقع');
        return;
      }

      const logIds: string[] = data.logIds ?? [];
      toast.undoable(
        `تقبّل الله! +${formatPoints(earnedPoints)} نقطة`,
        `تم تسجيل قضاء صلاة ${meta.label} الفائتة${isCongregation ? ' (جماعة)' : ' (منفردة)'}.`,
        () => undoLogs(logIds)
      );

      if (data.milestoneReached) {
        toast.info(
          `ما شاء الله! ${data.milestoneReached} صلاة مقضية`,
          'إنجاز جديد في رصيدك من الصلوات الفائتة.'
        );
      }

      await onLogged();
    } catch {
      toast.error('خطأ في الاتصال', 'تأكد من اتصالك بالإنترنت وحاول مجدداً.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleLogFullDay = async () => {
    if (submitting) return;
    setSubmitting('full_day');
    setConfirmFullDay(false);

    const fullDayTotal = isCongregation
      ? FULL_DAY_CONGREGATION_POINTS
      : FULL_DAY_POINTS;

    try {
      const res = await fetch('/api/prayers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'full_day', isCongregation }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر التسجيل', data.error || 'حدث خطأ غير متوقع');
        return;
      }

      const logIds: string[] = data.logIds ?? [];
      toast.undoable(
        `يوم كامل قضاء! +${formatPoints(fullDayTotal)} نقطة`,
        `تم تسجيل قضاء الـ 5 صلوات الفائتة كاملة${isCongregation ? ' (جماعة)' : ''}.`,
        () => undoLogs(logIds)
      );

      await onLogged();
    } catch {
      toast.error('خطأ في الاتصال', 'تعذر تسجيل اليوم الكامل.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleDeleteSingle = async (id: string, label: string) => {
    try {
      const res = await fetch(`/api/prayers/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        toast.error('تعذر الحذف', 'حاول مرة أخرى.');
        return;
      }
      toast.info('تم الحذف', `تمت إزالة قضاء صلاة ${label} من سجلك.`);
      await onLogged();
    } catch {
      toast.error('خطأ في الاتصال', 'تعذر حذف السجل.');
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm sm:rounded-3xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-extrabold text-[var(--text)] sm:text-lg">
              سجّل صلاة فائتة
            </h2>
            <span className="whitespace-nowrap rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold)] sm:px-2.5 sm:text-[11px]">
              قضاء فوائت
            </span>
          </div>
          <p className="mt-1 hidden text-xs text-[var(--text-muted)] sm:block">
            اضغط على الصلاة اللي قضيتها دلوقتي (بضغطة واحدة) عشان تنضاف لنقاطك في جدول الأسبوع.
          </p>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1.5 sm:rounded-2xl sm:px-3.5 sm:py-2">
          <span className="text-[11px] text-[var(--text-muted)] sm:text-xs">
            اليوم:
          </span>
          <span className="text-xs font-extrabold text-[var(--primary)] sm:text-sm">
            {todayPrayers} صلاة ({formatPoints(todayPoints)} ن)
          </span>
        </div>
      </div>

      {/* Compact Congregation / Individual Toggle */}
      <div className="mt-3 flex items-center justify-between gap-2 sm:mt-4 sm:rounded-2xl sm:border sm:border-[var(--border)] sm:bg-[var(--surface-muted)]/55 sm:p-2">
        <span className="hidden px-2 text-xs font-bold text-[var(--text-muted)] sm:inline">
          طريقة أداء القضاء:
        </span>
        <div className="grid w-full grid-cols-2 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-1 sm:inline-flex sm:w-auto sm:bg-[var(--surface)]">
          <button
            type="button"
            onClick={() => setIsCongregation(false)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition',
              !isCongregation
                ? 'bg-[var(--primary)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            )}
          >
            <LuUser className="h-3.5 w-3.5 shrink-0" />
            <span>منفردة</span>
          </button>
          <button
            type="button"
            onClick={() => setIsCongregation(true)}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold transition',
              isCongregation
                ? 'bg-[var(--gold)] text-white shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            )}
          >
            <LuUsers className="h-3.5 w-3.5 shrink-0" />
            <span>جماعة (+{CONGREGATION_BONUS} ن)</span>
          </button>
        </div>
      </div>

      {/* 5 Prayer Quick Buttons */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:grid-cols-5 sm:gap-2.5">
        {PRAYERS.map((prayer, idx) => {
          const Icon = PRAYER_ICONS[prayer.type];
          const isBusy = submitting === prayer.type;
          const displayPoints = getPrayerPoints(prayer.type, isCongregation);

          return (
            <button
              key={prayer.type}
              type="button"
              disabled={Boolean(submitting)}
              onClick={() => handleLogSingle(prayer.type)}
              className={cn(
                'group relative flex flex-col items-center justify-center rounded-2xl border bg-gradient-to-br p-2.5 text-center transition active:scale-[0.97] disabled:opacity-60 sm:p-3.5',
                idx === PRAYERS.length - 1 && 'col-span-2 sm:col-span-1',
                prayer.accentClass,
                'hover:shadow-md'
              )}
            >
              <div className="mb-1.5 flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--surface)]/80 shadow-xs transition group-hover:scale-105 sm:mb-2 sm:h-10 sm:w-10 sm:rounded-2xl">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <span className="text-sm font-extrabold text-[var(--text)] sm:text-base">
                {prayer.label}
              </span>
              <span className="mt-0.5 hidden text-[11px] text-[var(--text-muted)] sm:block">
                {prayer.shortDesc}
              </span>
              <span className="mt-1.5 inline-flex items-center gap-0.5 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--primary)] shadow-2xs sm:mt-2 sm:gap-1 sm:px-2.5 sm:text-xs">
                <LuPlus className="h-3 w-3" />
                {formatPoints(displayPoints)} نقطة
              </span>
              {isBusy && (
                <span className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[var(--surface)]/65 text-xs font-bold text-[var(--primary)] backdrop-blur-[1px]">
                  جاري التسجيل...
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Full Day + Recent Logs Toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border)] pt-4">
        <button
          type="button"
          disabled={Boolean(submitting)}
          onClick={() => setConfirmFullDay(true)}
          className="inline-flex items-center gap-2 rounded-2xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-4 py-2.5 text-xs font-extrabold text-[var(--primary)] transition hover:bg-[var(--primary)] hover:text-white disabled:opacity-60"
        >
          <LuCalendarCheck2 className="h-4 w-4" />
          <span>
            تسجيل قضاء يوم كامل (5 صلوات ={' '}
            {isCongregation
              ? `${FULL_DAY_CONGREGATION_POINTS} نقطة جماعة`
              : `${FULL_DAY_POINTS} نقطة`}
            )
          </span>
        </button>

        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[var(--text-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
        >
          <LuHistory className="h-4 w-4" />
          <span>آخر ما قضيته ({recentLogs.length})</span>
          <LuChevronDown
            className={cn('h-4 w-4 transition-transform', showHistory && 'rotate-180')}
          />
        </button>
      </div>

      {/* Collapsible Recent Logs */}
      {showHistory && (
        <div className="mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
          {recentLogs.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--text-muted)]">
              لم تسجل أي صلاة فائتة بعد — ابدأ بأول ضغطة فوق!
            </p>
          ) : (
            <div className="max-h-60 divide-y divide-[var(--border)] overflow-y-auto">
              {recentLogs.slice(0, 12).map((log) => {
                const meta = PRAYER_MAP[log.prayerType];
                return (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[var(--text)]">
                        قضاء {meta.label}
                      </span>
                      {log.isCongregation && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold)]">
                          <LuUsers className="h-3 w-3" />
                          جماعة
                        </span>
                      )}
                      <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--primary)]">
                        +{formatPoints(log.points)}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {formatRelativeArabic(log.createdAt)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSingle(log.id, meta.label)}
                      title="حذف هذا التسجيل"
                      className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <LuTrash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Confirm Full Day Modal */}
      {confirmFullDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <h3 className="text-base font-extrabold text-[var(--text)]">
              تأكيد قضاء يوم كامل
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              سيتم تسجيل قضاء يوم كامل (فجر + ظهر + عصر + مغرب + عشاء){' '}
              {isCongregation ? 'في جماعة ' : ''}
              وإضافة{' '}
              <strong className="text-[var(--primary)]">
                {isCongregation ? FULL_DAY_CONGREGATION_POINTS : FULL_DAY_POINTS}{' '}
                نقطة
              </strong>{' '}
              إلى رصيدك.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmFullDay(false)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleLogFullDay}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)]"
              >
                تأكيد التسجيل
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
