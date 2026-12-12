'use client';

import React, { useEffect, useState } from 'react';
import {
  LuAward,
  LuChevronDown,
  LuCrown,
  LuGift,
  LuTrophy,
} from 'react-icons/lu';
import { formatPoints, PRAYERS, type PrayerBreakdown } from '@/lib/prayers';
import { cn } from '@/lib/utils';
import { readClientCache, writeClientCache } from '@/lib/clientCache';
import { Avatar } from './Avatar';

interface MonthArchiveEntry {
  id: string;
  monthKey: string;
  monthLabel: string;
  title: string;
  winnerName: string;
  winnerImage?: string;
  winnerPrayersCount: number;
  winnerPoints: number;
}

interface HallEntry {
  userId: string;
  name: string;
  image?: string;
  wins: number;
  totalWinnerPoints: number;
}

interface ArchiveEntry {
  id: string;
  weekKey: string;
  weekRange: string;
  winnerName: string;
  winnerPoints: number;
  winnerPrayersCount: number;
  prizeNote: string;
  standings: {
    rank: number;
    userId: string;
    name: string;
    points: number;
    totalPrayers: number;
    breakdown: PrayerBreakdown;
  }[];
}

export function ChampionsClient() {
  const [currentMonthHolder, setCurrentMonthHolder] =
    useState<MonthArchiveEntry | null>(null);
  const [monthArchives, setMonthArchives] = useState<MonthArchiveEntry[]>([]);
  const [hallOfFame, setHallOfFame] = useState<HallEntry[]>([]);
  const [archives, setArchives] = useState<ArchiveEntry[]>([]);
  const [expandedWeek, setExpandedWeek] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cached = readClientCache<{
      currentMonthHolder?: MonthArchiveEntry | null;
      monthArchives?: MonthArchiveEntry[];
      hallOfFame: HallEntry[];
      archives: ArchiveEntry[];
    }>('champions:summary:v2', 10 * 60 * 1000);

    if (cached) {
      setCurrentMonthHolder(cached.currentMonthHolder ?? null);
      setMonthArchives(cached.monthArchives ?? []);
      setHallOfFame(cached.hallOfFame ?? []);
      setArchives(cached.archives ?? []);
      if (cached.archives?.[0]?.id) {
        setExpandedWeek(cached.archives[0].id);
      }
      setLoading(false);
    }

    fetch('/api/champions', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        setCurrentMonthHolder(data.currentMonthHolder ?? null);
        setMonthArchives(data.monthArchives ?? []);
        setHallOfFame(data.hallOfFame ?? []);
        setArchives(data.archives ?? []);
        if (data.archives?.[0]?.id) {
          setExpandedWeek(data.archives[0].id);
        }
        writeClientCache('champions:summary:v2', data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Monthly Title Holder (لقب الفترة - بطل الشهر) */}
      <section className="rounded-2xl border border-[var(--gold)]/40 bg-gradient-to-l from-[var(--gold-soft)] via-[var(--surface)] to-[var(--primary-soft)] p-3.5 shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex items-start gap-2.5 sm:items-center sm:gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--gold)] text-white shadow-sm sm:h-12 sm:w-12 sm:rounded-2xl">
            <LuCrown className="h-4.5 w-4.5 sm:h-6 sm:w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--gold)]">
              لقب الفترة الشهري
            </span>
            <h2 className="mt-1 text-sm font-extrabold leading-snug text-[var(--text)] sm:text-lg">
              {currentMonthHolder
                ? `${currentMonthHolder.title}: ${currentMonthHolder.winnerName}`
                : 'بطل الشهر — يُحسم بنهاية الشهر'}
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)] sm:text-xs">
              {currentMonthHolder
                ? `صاحب اللقب عن شهر ${currentMonthHolder.monthLabel} — قضى ${currentMonthHolder.winnerPrayersCount} صلاة (${formatPoints(currentMonthHolder.winnerPoints)} نقطة)`
                : 'يُمنح اللقب تلقائياً في نهاية كل شهر ميلادي لأكثر عضو قضى صلوات فائتة خلال الشهر.'}
            </p>
          </div>
        </div>

        {monthArchives.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
            {monthArchives.slice(1, 7).map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-bold text-[var(--text)]"
              >
                <LuCrown className="h-3.5 w-3.5 text-[var(--gold)]" />
                <span>{m.monthLabel}:</span>
                <span className="text-[var(--primary)]">{m.winnerName}</span>
                <span className="text-[var(--text-muted)]">
                  ({m.winnerPrayersCount} صلاة)
                </span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Hall of Fame */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm sm:rounded-3xl sm:p-5">
        <div className="flex items-start gap-2.5 sm:items-center">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--gold-soft)] text-[var(--gold)] sm:h-10 sm:w-10 sm:rounded-2xl">
            <LuTrophy className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-extrabold leading-snug text-[var(--text)] sm:text-lg">
              قاعة الأبطال (أكثر من فاز بالأسبوع)
            </h1>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-muted)] sm:text-xs">
              يُحفظ بطل كل أسبوع تلقائياً كل جمعة عند منتصف الليل.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-2xl bg-[var(--surface-muted)]"
              />
            ))}
          </div>
        ) : hallOfFame.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-xs text-[var(--text-muted)]">
            لم ينتهِ أي أسبوع بعد. سيتم تسجيل أول بطل بنهاية هذا الأسبوع يوم الجمعة!
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hallOfFame.map((entry, idx) => (
              <div
                key={entry.userId}
                className={cn(
                  'flex items-center justify-between rounded-2xl border p-4',
                  idx === 0
                    ? 'border-amber-400/40 bg-gradient-to-l from-amber-500/10 to-transparent'
                    : 'border-[var(--border)] bg-[var(--surface-muted)]/50'
                )}
              >
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--gold)] shadow-xs sm:h-10 sm:w-10 sm:rounded-2xl">
                    {idx === 0 ? (
                      <LuCrown className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                    ) : (
                      <LuAward className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
                    )}
                  </span>
                  <Avatar name={entry.name} image={entry.image} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-[var(--text)]">
                      {entry.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      مجموع نقاط الفوز: {formatPoints(entry.totalWinnerPoints)}
                    </p>
                  </div>
                </div>
                <div className="text-left">
                  <span className="text-lg font-extrabold text-[var(--primary)]">
                    {entry.wins}
                  </span>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    {entry.wins === 1 ? 'فوز' : 'مرات فوز'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Weekly Archives */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-sm sm:rounded-3xl sm:p-5">
        <h2 className="text-sm font-extrabold text-[var(--text)] sm:text-base">
          أرشيف الأسابيع السابقة
        </h2>

        {archives.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            لا توجد أسابيع مؤرشفة حتى الآن.
          </p>
        ) : (
          <div className="mt-3 space-y-3 sm:mt-4">
            {archives.map((arch) => {
              const open = expandedWeek === arch.id;
              return (
                <div
                  key={arch.id}
                  className="overflow-hidden rounded-2xl border border-[var(--border)]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedWeek(open ? null : arch.id)}
                    className="flex w-full flex-wrap items-center justify-between gap-2.5 bg-[var(--surface-muted)]/50 px-3 py-3 text-right transition hover:bg-[var(--surface-muted)] sm:px-4 sm:py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-extrabold text-[var(--text)] sm:text-sm">
                        {arch.weekRange}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] sm:text-xs">
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--gold)]">
                          <LuCrown className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                          <span>البطل: {arch.winnerName}</span>
                        </span>
                        <span>•</span>
                        <span className="whitespace-nowrap">
                          {formatPoints(arch.winnerPoints)}{' '}
                          <span className="sm:hidden">ن</span>
                          <span className="hidden sm:inline">نقطة</span> (
                          {arch.winnerPrayersCount} صلاة)
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {arch.prizeNote && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--gold-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--gold)]">
                          <LuGift className="h-3.5 w-3.5" />
                          {arch.prizeNote}
                        </span>
                      )}
                      <LuChevronDown
                        className={cn(
                          'h-4 w-4 text-[var(--text-muted)] transition-transform',
                          open && 'rotate-180'
                        )}
                      />
                    </div>
                  </button>

                  {open && (
                    <div className="divide-y divide-[var(--border)] bg-[var(--surface)]">
                      {arch.standings.map((s) => (
                        <div
                          key={s.userId}
                          className="space-y-2 px-3 py-2.5 text-xs sm:px-4"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-1 items-center gap-2">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] font-extrabold text-[var(--text)]">
                                {s.rank}
                              </span>
                              <span className="min-w-0 break-words font-bold text-[var(--text)]">
                                {s.name}
                              </span>
                            </div>
                            <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold text-[var(--text-muted)]">
                              ({s.totalPrayers} صلاة)
                            </span>
                          </div>

                          {/* All 5 prayers on one single row without scroll */}
                          <div className="grid grid-cols-5 gap-1">
                            {PRAYERS.map((p) => (
                              <div
                                key={p.type}
                                className="flex flex-col items-center justify-center rounded-lg bg-[var(--surface-muted)] px-1 py-1 text-center"
                              >
                                <span className="text-[9.5px] leading-tight text-[var(--text-muted)] sm:text-[10.5px]">
                                  {p.label}
                                </span>
                                <span className="mt-0.5 text-[11px] font-extrabold leading-tight text-[var(--text)] sm:text-xs">
                                  {s.breakdown[p.type]}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Points row underneath */}
                          <div className="flex justify-end">
                            <span className="rounded-lg bg-[var(--primary-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--primary)]">
                              {formatPoints(s.points)} نقطة
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
