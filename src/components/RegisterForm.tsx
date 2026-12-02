'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { FcGoogle } from 'react-icons/fc';
import {
  LuEye,
  LuEyeOff,
  LuKeyRound,
  LuLock,
  LuMail,
  LuUser,
} from 'react-icons/lu';
import { useToast } from './NotificationProvider';
import { ThemeToggle } from './ThemeToggle';

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, inviteCode }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error('تعذر إنشاء الحساب', data.error || 'تحقق من البيانات');
        return;
      }

      await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      toast.success(
        data.isFirstAdmin ? 'مرحباً بالأدمن الأول!' : 'تم إنشاء حسابك بنجاح',
        data.isFirstAdmin
          ? 'تم تعيينك كأدمن للمجموعة تلقائياً.'
          : 'أهلاً بك في شلة قضاء الفوائت.'
      );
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
          <h1 className="mt-4 text-2xl font-extrabold text-[var(--text)]">
            إنشاء حساب جديد
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            مطلوب كود الدعوة الخاص بالشلة (أو لو أنت أول عضو يسجل فستصبح الأدمن تلقائياً).
          </p>
        </div>

        {googleEnabled && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => signIn('google', { callbackUrl: '/' })}
              className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/70 px-4 py-3 text-sm font-bold text-[var(--text)] transition hover:border-[var(--primary)] hover:bg-[var(--surface-muted)]"
            >
              <FcGoogle className="h-5 w-5" />
              <span>التسجيل السريع بحساب Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border)]" />
              <span>أو أنشئ حساباً بالبريد</span>
              <span className="h-px flex-1 bg-[var(--border)]" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text)]">
              الاسم (يظهر في جدول الترتيب)
            </label>
            <div className="relative">
              <LuUser className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: أحمد محمد"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 py-2.5 pr-10 pl-3.5 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text)]">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <LuMail className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                dir="ltr"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 py-2.5 pr-10 pl-3.5 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text)]">
              كلمة المرور (6 أحرف على الأقل)
            </label>
            <div className="relative">
              <LuLock className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 py-2.5 pr-10 pl-10 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute top-1/2 left-3 -translate-y-1/2 rounded-lg p-1 text-[var(--text-muted)] transition hover:text-[var(--primary)]"
              >
                {showPassword ? (
                  <LuEyeOff className="h-4 w-4" />
                ) : (
                  <LuEye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text)]">
              كود الدعوة (Invite Code)
            </label>
            <div className="relative">
              <LuKeyRound className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="اطلبه من الأدمن"
                dir="ltr"
                className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 py-2.5 pr-10 pl-3.5 text-sm uppercase text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            {loading ? 'جاري إنشاء الحساب...' : 'تسجيل وانضمام'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
          عندك حساب بالفعل؟{' '}
          <Link
            href="/login"
            className="font-extrabold text-[var(--primary)] hover:underline"
          >
            تسجيل الدخول
          </Link>
        </p>
      </div>
    </div>
  );
}
