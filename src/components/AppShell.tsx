'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import {
  LuAward,
  LuBell,
  LuBookOpen,
  LuCheckCheck,
  LuDownload,
  LuFlame,
  LuHouse,
  LuLogOut,
  LuMegaphone,
  LuShieldCheck,
  LuSparkles,
  LuTrash2,
  LuTrophy,
  LuUser,
} from 'react-icons/lu';
import { ThemeToggle } from './ThemeToggle';
import { Avatar } from './Avatar';
import { usePwa } from './PwaRegister';
import { useToast } from './NotificationProvider';
import { PushToggleButton } from './PushToggleButton';
import { cn, formatRelativeArabic } from '@/lib/utils';
import { invalidateClientCachePrefix } from '@/lib/clientCache';

interface NotificationItem {
  id: string;
  type: 'overtake' | 'winner' | 'admin' | 'milestone' | 'community' | 'system';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

interface ShellUser {
  name?: string | null;
  image?: string | null;
  role?: 'member' | 'admin';
}

export function AppShell({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser?: ShellUser;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();
  const { canInstall, promptInstall } = usePwa();
  const toast = useToast();

  const [bellOpen, setBellOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  const activeHref = pendingHref ?? pathname;

  const activeUser = session?.user ?? initialUser;
  const isAdmin = activeUser?.role === 'admin';

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    if (!session?.user?.inviteVerified) return;
    fetchNotifications();
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [fetchNotifications, session?.user?.inviteVerified]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const markAllRead = async () => {
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  };

  const markOneRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  };

  const deleteOneNotification = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (target && !target.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
    await fetch('/api/notifications', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  };

  const clearAllNotifications = async () => {
    setNotifications([]);
    setUnreadCount(0);
    await fetch('/api/notifications', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  };

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      toast.success('تم تثبيت التطبيق', 'يمكنك الآن فتح "قضاء" مباشرة من شاشتك الرئيسية.');
    }
  };

  const navItems = [
    { href: '/', label: 'الرئيسية', icon: LuHouse },
    { href: '/community', label: 'المجتمع', icon: LuBookOpen },
    { href: '/champions', label: 'الأبطال', icon: LuTrophy },
    { href: '/profile', label: 'ملفي', icon: LuUser },
    ...(isAdmin
      ? [{ href: '/admin', label: 'الأدمن', icon: LuShieldCheck }]
      : []),
  ];

  const renderNotifIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'overtake':
        return <LuFlame className="h-4 w-4 text-amber-500" />;
      case 'winner':
        return <LuAward className="h-4 w-4 text-[var(--gold)]" />;
      case 'admin':
        return <LuMegaphone className="h-4 w-4 text-[var(--primary)]" />;
      case 'milestone':
        return <LuSparkles className="h-4 w-4 text-emerald-500" />;
      case 'community':
        return <LuBookOpen className="h-4 w-4 text-[var(--primary)]" />;
      default:
        return <LuBell className="h-4 w-4 text-[var(--text-muted)]" />;
    }
  };

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="flex shrink-0 items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/icons/logo-sm.png"
                alt="شعار قضاء"
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 rounded-2xl border border-[var(--border)] object-cover shadow-sm"
              />
              <div className="flex items-center gap-1.5">
                <span className="text-base font-extrabold tracking-tight text-[var(--text)]">
                  قضاء
                </span>
                <span className="rounded-full bg-[var(--primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--primary)]">
                  الفوائت
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="mr-2 hidden items-center gap-1 md:flex">
              {navItems.map((item) => {
                const active = activeHref === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    onClick={() => {
                      if (item.href !== pathname) setPendingHref(item.href);
                    }}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-sm font-semibold transition',
                      active
                        ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {canInstall && (
              <button
                type="button"
                onClick={handleInstall}
                title="تثبيت التطبيق"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--primary)] px-3 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--primary-hover)]"
              >
                <LuDownload className="h-3.5 w-3.5 shrink-0" />
                <span>تثبيت</span>
              </button>
            )}

            <ThemeToggle />

            {/* Notifications Bell */}
            <div className="relative" ref={bellRef}>
              <button
                type="button"
                onClick={() => {
                  setBellOpen((o) => !o);
                  if (!bellOpen) fetchNotifications();
                }}
                aria-label="الإشعارات"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
              >
                <LuBell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-xl">
                  <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                    <span className="text-sm font-bold text-[var(--text)]">
                      الإشعارات
                    </span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--primary)] hover:underline"
                        >
                          <LuCheckCheck className="h-3.5 w-3.5" />
                          تحديد كمقروء
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearAllNotifications}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-500 hover:underline"
                        >
                          <LuTrash2 className="h-3.5 w-3.5" />
                          مسح الكل
                        </button>
                      )}
                    </div>
                  </div>

                  <PushToggleButton compact />

                  <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
                        لا توجد إشعارات حالياً
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            'flex items-start gap-2 px-3.5 py-3 transition hover:bg-[var(--surface-muted)]',
                            !n.isRead && 'bg-[var(--primary-soft)]/50'
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!n.isRead) markOneRead(n.id);
                              if (n.link) {
                                setBellOpen(false);
                                router.push(n.link);
                              }
                            }}
                            className="flex min-w-0 flex-1 items-start gap-2.5 text-right"
                          >
                            <div className="mt-0.5 shrink-0">
                              {renderNotifIcon(n.type)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate text-xs font-bold text-[var(--text)]">
                                  {n.title}
                                </p>
                                <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                                  {formatRelativeArabic(n.createdAt)}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                                {n.message}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteOneNotification(n.id)}
                            aria-label="حذف الإشعار"
                            title="حذف الإشعار"
                            className="mt-0.5 shrink-0 rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <LuTrash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {activeUser ? (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href="/profile"
                  className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-1 pr-1.5 pl-3 transition hover:border-[var(--primary)]"
                >
                  <Avatar
                    name={activeUser.name || 'عضو'}
                    image={activeUser.image}
                    size="sm"
                  />
                  <span className="max-w-24 truncate text-xs font-bold text-[var(--text)]">
                    {activeUser.name || 'عضو'}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    invalidateClientCachePrefix('');
                    signOut({ callbackUrl: '/login' });
                  }}
                  aria-label="تسجيل الخروج"
                  title="تسجيل الخروج"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:border-rose-500/50 hover:text-rose-500"
                >
                  <LuLogOut className="h-4 w-4" />
                </button>
              </div>
            ) : status === 'loading' ? (
              <div className="hidden items-center gap-2 sm:flex">
                <div className="h-10 w-28 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]" />
                <div className="h-9 w-9 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]" />
              </div>
            ) : null}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 py-5 sm:py-7">{children}</main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)]/95 px-2 py-1.5 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          {navItems.map((item) => {
            const active = activeHref === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (item.href !== pathname) setPendingHref(item.href);
                }}
                className={cn(
                  'flex min-w-16 flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition',
                  active
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'text-[var(--text-muted)]'
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
