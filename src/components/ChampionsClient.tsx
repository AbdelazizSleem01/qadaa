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
    }>('champions:summary', 10 * 60 * 1000);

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
        writeClientCache('champions:summary', data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      {/* Monthly Title Holder (لقب الفترة - بطل الشهر) */}
      <section className="rounded-3xl border border-[var(--gold)]/40 bg-gradient-to-l from-[var(--gold-soft)] via-[var(--surface)] to-[var(--primary-soft)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold)] text-white shadow-sm">
              <LuCrown className="h-6 w-6" />
            </span>
            <div>
              <span className="rounded-full bg-[var(--gold-soft)] px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--gold)]">
                لقب الفترة الشهري
              </span>
              <h2 className="mt-1 text-lg font-extrabold text-[var(--text)]">
                {currentMonthHolder
                  ? `${currentMonthHolder.title}: ${currentMonthHolder.winnerName}`
                  : 'بطل الشهر — يُحسم بنهاية الشهر'}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {currentMonthHolder
                  ? `صاحب اللقب عن شهر ${currentMonthHolder.monthLabel} — قضى ${currentMonthHolder.winnerPrayersCount} صلاة (${formatPoints(currentMonthHolder.winnerPoints)} نقطة)`
                  : 'يُمنح اللقب تلقائياً في نهاية كل شهر ميلادي لأكثر عضو قضى صلوات فائتة خلال الشهر.'}
              </p>
            </div>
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
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--gold-soft)] text-[var(--gold)]">
            <LuTrophy className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-[var(--text)]">
              قاعة الأبطال (أكثر من فاز بالأسبوع)
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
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
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--gold)] shadow-xs">
                    {idx === 0 ? (
                      <LuCrown className="h-5 w-5" />
                    ) : (
                      <LuAward className="h-5 w-5" />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-[var(--text)]">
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
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="text-base font-extrabold text-[var(--text)]">
          أرشيف الأسابيع السابقة
        </h2>

        {archives.length === 0 ? (
          <p className="mt-4 text-xs text-[var(--text-muted)]">
            لا توجد أسابيع مؤرشفة حتى الآن.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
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
                    className="flex w-full flex-wrap items-center justify-between gap-3 bg-[var(--surface-muted)]/50 px-4 py-3.5 text-right transition hover:bg-[var(--surface-muted)]"
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[var(--text)]">
                        {arch.weekRange}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1 font-bold text-[var(--gold)]">
                          <LuCrown className="h-3.5 w-3.5" />
                          البطل: {arch.winnerName}
                        </span>
                        <span>•</span>
                        <span>
                          {formatPoints(arch.winnerPoints)} نقطة (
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
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--surface-muted)] font-extrabold text-[var(--text)]">
                              {s.rank}
                            </span>
                            <span className="font-bold text-[var(--text)]">
                              {s.name}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              ({s.totalPrayers} صلاة)
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {PRAYERS.map((p) => (
                              <span
                                key={p.type}
                                className="rounded-lg bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
                              >
                                {p.label}: {s.breakdown[p.type]}
                              </span>
                            ))}
                            <span className="font-extrabold text-[var(--primary)]">
                              {formatPoints(s.points)} ن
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
