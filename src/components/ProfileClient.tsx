'use client';

import React, { useEffect, useState } from 'react';
import { signOut } from 'next-auth/react';
import {
  LuAward,
  LuCalendarDays,
  LuFlame,
  LuLock,
  LuLogOut,
  LuSave,
  LuTarget,
  LuUser,
} from 'react-icons/lu';
import { Avatar } from './Avatar';
import { useToast } from './NotificationProvider';
import { PushToggleButton } from './PushToggleButton';
import { formatPoints, PRAYERS, type PrayerBreakdown } from '@/lib/prayers';
import {
  invalidateClientCachePrefix,
  readClientCache,
  writeClientCache,
} from '@/lib/clientCache';

interface ProfileData {
  profile: {
    id: string;
    name: string;
    email: string;
    image?: string;
    role: 'member' | 'admin';
    personalGoalDays: number;
    createdAt?: string;
  };
  stats: {
    weekPoints: number;
    weekPrayers: number;
    allPoints: number;
    allPrayers: number;
    allBreakdown: PrayerBreakdown;
    streak: number;
    uniqueDays: number;
    winsCount: number;
  };
}

export function ProfileClient() {
  const toast = useToast();
  const [data, setData] = useState<ProfileData | null>(null);
  const [name, setName] = useState('');
  const [goalDays, setGoalDays] = useState(0);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadProfile = React.useCallback(() => {
    setLoadError(false);
    const cached = readClientCache<ProfileData>('profile:me', 5 * 60 * 1000);
    if (cached) {
      setData(cached);
      setName(cached.profile.name);
      setGoalDays(cached.profile.personalGoalDays || 0);
    }

    fetch('/api/profile', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw new Error('profile_failed');
        return r.json();
      })
      .then((payload: ProfileData) => {
        setData(payload);
        setName(payload.profile.name);
        setGoalDays(payload.profile.personalGoalDays || 0);
        writeClientCache('profile:me', payload);
      })
      .catch(() => {
        if (!cached) setLoadError(true);
      });
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, personalGoalDays: Number(goalDays) || 0 }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error('تعذر الحفظ', json.error || 'حاول مرة أخرى');
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              profile: {
                ...prev.profile,
                name: json.profile.name,
                personalGoalDays: json.profile.personalGoalDays,
              },
            }
          : prev
      );
      invalidateClientCachePrefix('profile:');
      invalidateClientCachePrefix('leaderboard:');
      toast.success('تم الحفظ', 'تم تحديث ملفك وهدفك الشخصي بنجاح.');
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return (
      <div className="rounded-3xl border border-rose-500/30 bg-[var(--surface)] p-6 text-center">
        <p className="text-sm font-bold text-[var(--text)]">
          تعذر تحميل بيانات الملف الشخصي
        </p>
        <button
          type="button"
          onClick={loadProfile}
          className="mt-3 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)]"
        >
          إعادة المحاولة
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-36 animate-pulse rounded-3xl bg-[var(--surface)]" />
        <div className="h-64 animate-pulse rounded-3xl bg-[var(--surface)]" />
      </div>
    );
  }

  const targetPrayers = goalDays * 5;
  const progressPct =
    targetPrayers > 0
      ? Math.min(100, Math.round((data.stats.allPrayers / targetPrayers) * 100))
      : 0;
  const maxPrayerCount = Math.max(
    1,
    ...PRAYERS.map((p) => data.stats.allBreakdown[p.type])
  );
  const daysInApp = data.profile.createdAt
    ? Math.max(
        1,
        Math.floor(
          (Date.now() - new Date(data.profile.createdAt).getTime()) /
            (1000 * 60 * 60 * 24)
        ) + 1
      )
    : 1;

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <Avatar
            name={data.profile.name}
            image={data.profile.image}
            size="lg"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold text-[var(--text)]">
                {data.profile.name}
              </h1>
              {data.profile.role === 'admin' && (
                <span className="rounded-full bg-[var(--primary-soft)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                  أدمن
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)]" dir="ltr">
              {data.profile.email}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--text-muted)]">
              <LuCalendarDays className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span>
                في التطبيق منذ {daysInApp}{' '}
                {daysInApp === 1 ? 'يوم' : daysInApp === 2 ? 'يومين' : daysInApp <= 10 ? 'أيام' : 'يوماً'}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-500 hover:text-white dark:text-rose-400"
        >
          <LuLogOut className="h-4 w-4" />
          <span>تسجيل الخروج</span>
        </button>
      </section>

      {/* Stats Summary */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">إجمالي النقاط</p>
          <p className="mt-1 text-xl font-extrabold text-[var(--primary)]">
            {formatPoints(data.stats.allPoints)}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs text-[var(--text-muted)]">الصلوات المقضية</p>
          <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
            {data.stats.allPrayers}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <LuFlame className="h-3.5 w-3.5 text-orange-500" />
            <span>الاستمرارية</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
            {data.stats.streak} يوم
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <LuAward className="h-3.5 w-3.5 text-[var(--gold)]" />
            <span>بطل الأسبوع</span>
          </div>
          <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
            {data.stats.winsCount} مرة
          </p>
        </div>
      </section>

      {/* Prayer Breakdown Bars */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="text-base font-extrabold text-[var(--text)]">
          تفصيل الفوائت التي قضيتها
        </h2>
        <div className="mt-4 space-y-3">
          {PRAYERS.map((p) => {
            const count = data.stats.allBreakdown[p.type];
            const width = Math.round((count / maxPrayerCount) * 100);
            return (
              <div key={p.type}>
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-[var(--text)]">{p.label}</span>
                  <span className="text-[var(--text-muted)]">{count} صلاة</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    style={{ width: `${count > 0 ? Math.max(6, width) : 0}%` }}
                    className="h-full rounded-full bg-[var(--primary)] transition-all duration-500"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Private Goal & Name Form */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <LuTarget className="h-5 w-5 text-[var(--primary)]" />
          <h2 className="text-base font-extrabold text-[var(--text)]">
            إعدادات الحساب وهدفك الشخصي
          </h2>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text)]">
              <LuUser className="h-3.5 w-3.5 text-[var(--text-muted)]" />
              <span>الاسم في المجموعة</span>
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-4 py-2.5 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-[var(--text)]">
                هدفك التقديري (عدد أيام الفوائت التي تنوي قضاءها)
              </label>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                <LuLock className="h-3 w-3" />
                سري — لا يراه أحد غيرك
              </span>
            </div>
            <input
              type="number"
              min={0}
              max={36500}
              value={goalDays}
              onChange={(e) => setGoalDays(Number(e.target.value))}
              placeholder="مثال: 365 يوم"
              className="mt-2.5 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
            />

            {goalDays > 0 && (
              <div className="mt-3">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-[var(--text-muted)]">
                    قضيت {data.stats.allPrayers} من أصل {targetPrayers} صلاة
                  </span>
                  <span className="font-extrabold text-[var(--primary)]">
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface)]">
                  <div
                    style={{ width: `${progressPct}%` }}
                    className="h-full rounded-full bg-[var(--gold)] transition-all duration-500"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--primary)] px-5 py-2.5 text-sm font-extrabold text-white transition hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            <LuSave className="h-4 w-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </form>

        <div className="mt-5 border-t border-[var(--border)] pt-5">
          <PushToggleButton />
        </div>
      </section>
    </div>
  );
}
