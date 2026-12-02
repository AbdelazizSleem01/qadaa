'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { FcGoogle } from 'react-icons/fc';
import { LuEye, LuEyeOff, LuLock, LuMail } from 'react-icons/lu';
import { useToast } from './NotificationProvider';
import { ThemeToggle } from './ThemeToggle';
import { toFriendlyArabicError } from '@/lib/errors';

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errParam = params.get('error');
    if (errParam) {
      toast.error('تعذر تسجيل الدخول', toFriendlyArabicError(errParam));
    }
  }, [toast]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    try {
      const res = await signIn('credentials', {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        toast.error('تعذر تسجيل الدخول', toFriendlyArabicError(res.error));
        return;
      }

      toast.success('أهلاً بعودتك', 'تم تسجيل الدخول بنجاح.');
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
            تسجيل الدخول — قضاء
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            تطبيق خاص بالشباب لمتابعة قضاء الصلوات الفائتة وتشجيع بعضكم على الثبات.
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
              <span>الدخول السريع بحساب Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-xs text-[var(--text-muted)]">
              <span className="h-px flex-1 bg-[var(--border)]" />
              <span>أو بالبريد الإلكتروني</span>
              <span className="h-px flex-1 bg-[var(--border)]" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text)]">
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
            <label className="mb-1.5 block text-xs font-bold text-[var(--text)]">
              كلمة المرور
            </label>
            <div className="relative">
              <LuLock className="pointer-events-none absolute top-3.5 right-3.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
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

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-2xl bg-[var(--primary)] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[var(--primary-hover)] disabled:opacity-60"
          >
            {loading ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
          لسه معندكش حساب؟{' '}
          <Link
            href="/register"
            className="font-extrabold text-[var(--primary)] hover:underline"
          >
            انضم بكود الدعوة
          </Link>
        </p>
      </div>
    </div>
  );
}
