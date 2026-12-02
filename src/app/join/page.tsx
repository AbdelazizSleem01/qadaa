'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { LuKeyRound, LuLogOut } from 'react-icons/lu';
import { useToast } from '@/components/NotificationProvider';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function JoinPage() {
  const router = useRouter();
  const { data: session, status, update } = useSession();
  const toast = useToast();
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    } else if (status === 'authenticated' && session?.user?.inviteVerified) {
      router.replace('/');
    }
  }, [router, session?.user?.inviteVerified, status]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch('/api/auth/verify-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error('كود غير صحيح', data.error || 'تأكد من كود الدعوة');
        return;
      }

      await update();
      toast.success('تم التحقق!', 'أهلاً بك في المجموعة.');
      router.push('/');
      router.refresh();
    } catch {
      toast.error('خطأ في الاتصال', 'حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-4 flex w-full max-w-md justify-end">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/logo-sm.png"
            alt="شعار قضاء"
            width={64}
            height={64}
            className="h-16 w-16 rounded-2xl border border-[var(--border)] object-cover shadow-md"
          />
          <h1 className="mt-4 text-xl font-extrabold text-[var(--text)]">
            أدخل كود الدعوة للمجموعة
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            مرحباً {session?.user?.name || ''}! لأن التطبيق مخصص لشلتكم فقط، يرجى إدخال كود الدعوة مرة واحدة لتفعيل حسابك.
          </p>
        </div>

        <form onSubmit={handleVerify} className="mt-6 space-y-4">
          <div className="relative">
            <LuKeyRound className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-[var(--text-muted)]" />
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="مثال: QADAA2026"
              dir="ltr"
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 py-3 pr-10 pl-3.5 text-center text-sm font-bold uppercase tracking-widest text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            {loading ? 'جاري التحقق...' : 'تأكيد والانضمام'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: '/login' })}
          className="mt-5 flex w-full items-center justify-center gap-1.5 text-xs font-bold text-[var(--text-muted)] hover:text-rose-500"
        >
          <LuLogOut className="h-3.5 w-3.5" />
          <span>تسجيل الخروج</span>
        </button>
      </div>
    </div>
  );
}
