'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  LuBellRing,
  LuEye,
  LuEyeOff,
  LuKeyRound,
  LuMegaphone,
  LuSave,
  LuSend,
  LuShieldCheck,
  LuTrash2,
  LuUsers,
} from 'react-icons/lu';
import { useToast } from './NotificationProvider';
import { formatPoints, PRAYER_MAP, type PrayerType } from '@/lib/prayers';
import { cn, formatRelativeArabic } from '@/lib/utils';

interface AdminPayload {
  kpis: {
    totalMembers: number;
    activeMembers: number;
    totalPrayersAllTime: number;
    totalPrayersThisWeek: number;
    currentWeekRange: string;
  };
  settings: {
    groupName: string;
    inviteCode: string;
    currentPrizeNote: string;
  };
  members: {
    id: string;
    name: string;
    email: string;
    role: 'member' | 'admin';
    provider: string;
    inviteVerified: boolean;
    isActive: boolean;
    hiddenFromLeaderboard: boolean;
    allPoints: number;
    allPrayers: number;
  }[];
  recentLogs: {
    id: string;
    userName: string;
    prayerType: PrayerType;
    points: number;
    createdAt: string;
  }[];
}

export function AdminClient({ currentUserId }: { currentUserId: string }) {
  const toast = useToast();
  const [data, setData] = useState<AdminPayload | null>(null);
  const [groupName, setGroupName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [prizeNote, setPrizeNote] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceMsg, setAnnounceMsg] = useState('');
  const [sendingAnnounce, setSendingAnnounce] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);

  const [passwordModalMember, setPasswordModalMember] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [deleteModalMember, setDeleteModalMember] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [deletingMember, setDeletingMember] = useState(false);

  const loadAdmin = useCallback(async () => {
    const res = await fetch('/api/admin', { cache: 'no-store' });
    if (!res.ok) return;
    const json: AdminPayload = await res.json();
    setData(json);
    setGroupName(json.settings.groupName);
    setInviteCode(json.settings.inviteCode);
    setPrizeNote(json.settings.currentPrizeNote);
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_settings',
          groupName,
          inviteCode,
          currentPrizeNote: prizeNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error('تعذر الحفظ', json.error || 'تحقق من القيم');
        return;
      }
      toast.success('تم الحفظ', 'تم تحديث إعدادات المجموعة وكود الدعوة.');
      await loadAdmin();
    } finally {
      setSavingSettings(false);
    }
  };

  const updateMember = async (
    memberId: string,
    patch: {
      role?: 'member' | 'admin';
      isActive?: boolean;
      inviteVerified?: boolean;
      hiddenFromLeaderboard?: boolean;
    }
  ) => {
    const res = await fetch('/api/admin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_member', memberId, ...patch }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error('تعذر التعديل', json.error || 'حدث خطأ');
      return;
    }
    toast.success('تم التحديث', 'تم تعديل حالة العضو.');
    await loadAdmin();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalMember || savingPassword) return;
    setSavingPassword(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reset_password',
          memberId: passwordModalMember.id,
          newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error('تعذر تغيير كلمة المرور', json.error || 'حاول مرة أخرى');
        return;
      }
      toast.success(
        'تم تغيير كلمة المرور',
        `تم تعيين كلمة مرور جديدة لحساب ${passwordModalMember.name}.`
      );
      setPasswordModalMember(null);
      setNewPassword('');
      setShowNewPassword(false);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteMember = async () => {
    if (!deleteModalMember || deletingMember) return;
    setDeletingMember(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ memberId: deleteModalMember.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error('تعذر حذف الحساب', json.error || 'حاول مرة أخرى');
        return;
      }
      toast.info(
        'تم حذف الحساب',
        `تم حذف حساب ${deleteModalMember.name} وجميع بياناته نهائياً.`
      );
      setDeleteModalMember(null);
      await loadAdmin();
    } finally {
      setDeletingMember(false);
    }
  };

  const deleteLog = async (logId: string) => {
    const res = await fetch(`/api/prayers/${logId}`, { method: 'DELETE' });
    if (!res.ok) {
      toast.error('تعذر الحذف', 'حاول مرة أخرى.');
      return;
    }
    toast.info('تم الحذف', 'تمت إزالة السجل من قاعدة البيانات.');
    await loadAdmin();
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAnnounce(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'broadcast',
          title: announceTitle,
          message: announceMsg,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error('تعذر الإرسال', json.error || 'تحقق من الحقول');
        return;
      }
      setAnnounceTitle('');
      setAnnounceMsg('');
      toast.success('تم إرسال الإشعار', 'وصل التنبيه لجميع أعضاء الشلة.');
    } finally {
      setSendingAnnounce(false);
    }
  };

  const handleSendDailyReminder = async () => {
    if (sendingReminder) return;
    setSendingReminder(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send_daily_reminder' }),
      });
      if (!res.ok) {
        toast.error('تعذر الإرسال', 'حاول مرة أخرى.');
        return;
      }
      toast.success(
        'تم إرسال تذكير آخر اليوم',
        'وصلت رسالة التذكير لكل الشباب داخل التطبيق وعلى أجهزتهم.'
      );
    } finally {
      setSendingReminder(false);
    }
  };

  if (!data) {
    return (
      <div className="space-y-4">
        <div className="h-28 animate-pulse rounded-3xl bg-[var(--surface)]" />
        <div className="h-64 animate-pulse rounded-3xl bg-[var(--surface)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + KPIs */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
            <LuShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-extrabold text-[var(--text)]">
              لوحة تحكم الأدمن
            </h1>
            <p className="text-xs text-[var(--text-muted)]">
              {data.kpis.currentWeekRange}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <p className="text-xs text-[var(--text-muted)]">إجمالي الأعضاء</p>
            <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
              {data.kpis.totalMembers}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <p className="text-xs text-[var(--text-muted)]">أعضاء مفعلون</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {data.kpis.activeMembers}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <p className="text-xs text-[var(--text-muted)]">فوائت هذا الأسبوع</p>
            <p className="mt-1 text-xl font-extrabold text-[var(--primary)]">
              {data.kpis.totalPrayersThisWeek}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-3">
            <p className="text-xs text-[var(--text-muted)]">إجمالي الفوائت</p>
            <p className="mt-1 text-xl font-extrabold text-[var(--text)]">
              {data.kpis.totalPrayersAllTime}
            </p>
          </div>
        </div>
      </section>

      {/* Group Settings + Broadcast */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <LuKeyRound className="h-5 w-5 text-[var(--primary)]" />
            <h2 className="text-base font-extrabold text-[var(--text)]">
              إعدادات الشلة وكود الدعوة
            </h2>
          </div>

          <form onSubmit={handleSaveSettings} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--text)]">
                اسم المجموعة
              </label>
              <input
                type="text"
                required
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--text)]">
                كود الدعوة (Invite Code)
              </label>
              <input
                type="text"
                required
                minLength={3}
                dir="ltr"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2 text-sm font-bold uppercase tracking-wider text-[var(--text)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--text)]">
                جائزة الأسبوع الحالي
              </label>
              <input
                type="text"
                value={prizeNote}
                onChange={(e) => setPrizeNote(e.target.value)}
                placeholder="مثال: عزومة عشاء من الشلة كلها"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
            >
              <LuSave className="h-4 w-4" />
              <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
            </button>
          </form>
        </section>

        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <LuMegaphone className="h-5 w-5 text-[var(--gold)]" />
            <h2 className="text-base font-extrabold text-[var(--text)]">
              إرسال إشعار جماعي للشباب
            </h2>
          </div>

          <form onSubmit={handleBroadcast} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--text)]">
                عنوان الإشعار
              </label>
              <input
                type="text"
                required
                value={announceTitle}
                onChange={(e) => setAnnounceTitle(e.target.value)}
                placeholder="مثال: تذكير نهاية الأسبوع"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[var(--text)]">
                نص الرسالة
              </label>
              <textarea
                required
                rows={3}
                value={announceMsg}
                onChange={(e) => setAnnounceMsg(e.target.value)}
                placeholder="اكتب رسالة تشجيعية أو إعلان الجائزة..."
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 px-3.5 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={sendingAnnounce}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--gold)] px-4 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <LuSend className="h-4 w-4" />
                <span>{sendingAnnounce ? 'جاري الإرسال...' : 'إرسال للجميع'}</span>
              </button>

              <button
                type="button"
                disabled={sendingReminder}
                onClick={handleSendDailyReminder}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--primary)]/30 bg-[var(--primary-soft)] px-3.5 py-2.5 text-xs font-extrabold text-[var(--primary)] transition hover:bg-[var(--primary)] hover:text-white disabled:opacity-60"
              >
                <LuBellRing className="h-4 w-4" />
                <span>
                  {sendingReminder
                    ? 'جاري الإرسال...'
                    : 'إرسال تذكير آخر اليوم الآن'}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Members Management */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <LuUsers className="h-5 w-5 text-[var(--primary)]" />
          <h2 className="text-base font-extrabold text-[var(--text)]">
            إدارة الأعضاء ({data.members.length})
          </h2>
        </div>

        <div className="mt-4 divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)]">
          {data.members.map((m) => {
            const isSelf = m.id === currentUserId;
            return (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-[var(--text)]">
                      {m.name}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        m.role === 'admin'
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                          : 'bg-[var(--surface-muted)] text-[var(--text-muted)]'
                      )}
                    >
                      {m.role === 'admin' ? 'أدمن' : 'عضو'}
                    </span>
                    {!m.inviteVerified && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600">
                        بانتظار الكود
                      </span>
                    )}
                    {!m.isActive && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                        موقوف
                      </span>
                    )}
                    {m.hiddenFromLeaderboard && (
                      <span className="rounded-full bg-slate-500/15 px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                        مخفي من الترتيب
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {m.email} • {m.allPrayers} صلاة ({formatPoints(m.allPoints)} ن)
                  </p>
                </div>

                <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:flex-nowrap">
                  {!m.inviteVerified && (
                    <button
                      type="button"
                      onClick={() => updateMember(m.id, { inviteVerified: true })}
                      className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5 text-[11px] font-bold text-emerald-600 hover:bg-emerald-500 hover:text-white sm:flex-none sm:px-2.5 sm:text-xs"
                    >
                      تأكيد الكود
                    </button>
                  )}

                  <button
                    type="button"
                    title={
                      m.hiddenFromLeaderboard
                        ? 'إظهار في جدول الترتيب'
                        : 'إخفاء من جدول الترتيب فقط'
                    }
                    onClick={() =>
                      updateMember(m.id, {
                        hiddenFromLeaderboard: !m.hiddenFromLeaderboard,
                      })
                    }
                    className={cn(
                      'inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-bold sm:flex-none sm:px-2.5 sm:text-xs',
                      m.hiddenFromLeaderboard
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 hover:bg-amber-500 hover:text-white'
                        : 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)] hover:border-[var(--primary)]'
                    )}
                  >
                    {m.hiddenFromLeaderboard ? (
                      <>
                        <LuEye className="h-3.5 w-3.5 shrink-0" />
                        <span>إظهار بالترتيب</span>
                      </>
                    ) : (
                      <>
                        <LuEyeOff className="h-3.5 w-3.5 shrink-0" />
                        <span>إخفاء من الترتيب</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    title="تغيير كلمة المرور"
                    onClick={() => {
                      setPasswordModalMember({ id: m.id, name: m.name });
                      setNewPassword('');
                      setShowNewPassword(false);
                    }}
                    className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-[11px] font-bold text-[var(--text)] hover:border-[var(--primary)] sm:flex-none sm:px-2.5 sm:text-xs"
                  >
                    <LuKeyRound className="h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                    <span>كلمة المرور</span>
                  </button>

                  {!isSelf && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          updateMember(m.id, {
                            role: m.role === 'admin' ? 'member' : 'admin',
                          })
                        }
                        className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-[11px] font-bold text-[var(--text)] hover:border-[var(--primary)] sm:flex-none sm:px-2.5 sm:text-xs"
                      >
                        {m.role === 'admin' ? 'جعله عضو' : 'ترقية لأدمن'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          updateMember(m.id, { isActive: !m.isActive })
                        }
                        className={cn(
                          'inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-bold sm:flex-none sm:px-2.5 sm:text-xs',
                          m.isActive
                            ? 'border-amber-500/30 text-amber-600 hover:bg-amber-500/10'
                            : 'border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10'
                        )}
                      >
                        {m.isActive ? 'إيقاف' : 'تفعيل'}
                      </button>

                      <button
                        type="button"
                        title="حذف الحساب نهائياً"
                        onClick={() =>
                          setDeleteModalMember({ id: m.id, name: m.name })
                        }
                        className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-500 hover:text-white sm:flex-none sm:px-2.5 sm:text-xs"
                      >
                        <LuTrash2 className="h-3.5 w-3.5 shrink-0" />
                        <span>حذف</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent Logs Moderation */}
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <h2 className="text-base font-extrabold text-[var(--text)]">
          آخر التسجيلات في الشلة (للمراجعة والتصحيح)
        </h2>

        <div className="mt-4 max-h-80 divide-y divide-[var(--border)] overflow-y-auto rounded-2xl border border-[var(--border)]">
          {data.recentLogs.length === 0 ? (
            <p className="p-6 text-center text-xs text-[var(--text-muted)]">
              لا توجد تسجيلات بعد.
            </p>
          ) : (
            data.recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[var(--text)]">
                    {log.userName}
                  </span>
                  <span className="text-[var(--text-muted)]">قضى</span>
                  <span className="font-bold text-[var(--primary)]">
                    {PRAYER_MAP[log.prayerType]?.label ?? log.prayerType}
                  </span>
                  <span className="rounded-md bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-bold">
                    +{formatPoints(log.points)}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {formatRelativeArabic(log.createdAt)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => deleteLog(log.id)}
                  title="حذف التسجيل"
                  className="rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <LuTrash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Reset Member Password Modal */}
      {passwordModalMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl"
          >
            <h3 className="text-base font-extrabold text-[var(--text)]">
              تغيير كلمة المرور — {passwordModalMember.name}
            </h3>
            <p className="mt-1.5 text-xs text-[var(--text-muted)]">
              أدخل كلمة المرور الجديدة (6 أحرف على الأقل) ليتمكن من الدخول بها مباشرة.
            </p>

            <div className="relative mt-4">
              <input
                type={showNewPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="كلمة المرور الجديدة"
                dir="ltr"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 py-2.5 pr-3.5 pl-10 text-sm text-[var(--text)] outline-none focus:border-[var(--primary)]"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((v) => !v)}
                aria-label={
                  showNewPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                }
                className="absolute top-1/2 left-3 -translate-y-1/2 rounded-lg p-1 text-[var(--text-muted)] hover:text-[var(--primary)]"
              >
                {showNewPassword ? (
                  <LuEyeOff className="h-4 w-4" />
                ) : (
                  <LuEye className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPasswordModalMember(null);
                  setNewPassword('');
                }}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)] disabled:opacity-60"
              >
                {savingPassword ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Member Confirmation Modal */}
      {deleteModalMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl">
            <h3 className="text-base font-extrabold text-rose-600 dark:text-rose-400">
              حذف الحساب نهائياً — {deleteModalMember.name}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
              هل أنت متأكد؟ سيتم حذف حساب هذا العضو نهائياً مع جميع صلواته المسجلة وإشعاراته، ولا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalMember(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletingMember}
                onClick={handleDeleteMember}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingMember ? 'جاري الحذف...' : 'تأكيد الحذف النهائي'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
