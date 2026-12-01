'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LuBellOff, LuBellRing, LuSmartphone } from 'react-icons/lu';
import { useToast } from './NotificationProvider';
import { cn } from '@/lib/utils';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

interface PushToggleButtonProps {
  compact?: boolean;
}

export function PushToggleButton({ compact = false }: PushToggleButtonProps) {
  const toast = useToast();
  const [supported, setSupported] = useState(false);
  const [needsIosInstall, setNeedsIosInstall] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const checkStatus = useCallback(async () => {
    if (typeof window === 'undefined') return;

    const ua = window.navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua);
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;

    if (isIOS && !isStandalone) {
      setNeedsIosInstall(true);
      setSupported(false);
      setLoading(false);
      return;
    }

    const hasApis =
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;

    setSupported(hasApis);
    if (!hasApis) {
      setLoading(false);
      return;
    }

    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      setSubscribed(Boolean(existing) && Notification.permission === 'granted');
    } catch {
      setSubscribed(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  const handleEnable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error(
          'لم يتم السماح بالإشعارات',
          'فعّل إذن الإشعارات من إعدادات المتصفح ليصلك تنبيه على جهازك.'
        );
        return;
      }

      let publicKey =
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || '';
      if (!publicKey) {
        const cfgRes = await fetch('/api/push/subscribe', {
          cache: 'no-store',
        });
        if (cfgRes.ok) {
          const cfg = await cfgRes.json();
          publicKey = cfg.publicKey || '';
        }
      }

      if (!publicKey) {
        toast.error(
          'الإشعارات غير مهيأة بعد',
          'يرجى إضافة مفاتيح VAPID في إعدادات الخادم.'
        );
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }));

      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) {
        toast.error('تعذر تفعيل الإشعارات', 'حاول مرة أخرى.');
        return;
      }

      setSubscribed(true);
      toast.success(
        'تم تفعيل إشعارات الموبايل!',
        'ستصلك التنبيهات على جهازك حتى لو التطبيق مغلق.'
      );
    } catch {
      toast.error(
        'تعذر التفعيل',
        'تأكد من فتح التطبيق عبر HTTPS أو localhost ثم حاول مجدداً.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const endpoint = sub?.endpoint;
      if (sub) {
        await sub.unsubscribe();
      }
      await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      setSubscribed(false);
      toast.info('تم إيقاف إشعارات الموبايل', 'يمكنك إعادة تفعيلها في أي وقت.');
    } catch {
      toast.error('تعذر الإيقاف', 'حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return null;

  if (needsIosInstall) {
    if (compact) {
      return (
        <div className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 px-4 py-2.5 text-[11px] leading-relaxed text-[var(--text-muted)]">
          لتفعيل إشعارات الآيفون: اضغط مشاركة ثم{' '}
          <strong className="text-[var(--text)]">إضافة للشاشة الرئيسية</strong>{' '}
          وافتح التطبيق منها.
        </div>
      );
    }
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 text-xs">
        <LuSmartphone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
        <p className="leading-relaxed text-[var(--text-muted)]">
          لتفعيل إشعارات الآيفون، اضغط زر المشاركة في المتصفح ثم{' '}
          <strong className="text-[var(--text)]">إضافة للشاشة الرئيسية</strong>{' '}
          وافتح التطبيق من الأيقونة لتفعيل الإشعارات.
        </p>
      </div>
    );
  }

  if (!supported) return null;

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-muted)]/50 px-4 py-2.5">
        <span className="text-[11px] font-bold text-[var(--text)]">
          إشعارات الموبايل (حتى لو مغلق)
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={subscribed ? handleDisable : handleEnable}
          className={cn(
            'inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold transition disabled:opacity-60',
            subscribed
              ? 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-rose-500'
              : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]'
          )}
        >
          {subscribed ? (
            <>
              <LuBellOff className="h-3 w-3" />
              <span>{busy ? '...' : 'إيقاف'}</span>
            </>
          ) : (
            <>
              <LuBellRing className="h-3 w-3" />
              <span>{busy ? '...' : 'تفعيل'}</span>
            </>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-4">
      <div>
        <p className="text-xs font-extrabold text-[var(--text)]">
          إشعارات الموبايل الخارجية (Push Notifications)
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
          يصلك إشعار على جهازك عند رسائل الأدمن أو تقدم أحد أصحابك عليك، حتى لو التطبيق مغلق.
        </p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={subscribed ? handleDisable : handleEnable}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition disabled:opacity-60',
          subscribed
            ? 'border border-rose-500/30 bg-rose-500/10 text-rose-600 hover:bg-rose-500 hover:text-white dark:text-rose-400'
            : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]'
        )}
      >
        {subscribed ? (
          <>
            <LuBellOff className="h-4 w-4" />
            <span>{busy ? 'جاري الإيقاف...' : 'إيقاف إشعارات الجهاز'}</span>
          </>
        ) : (
          <>
            <LuBellRing className="h-4 w-4" />
            <span>{busy ? 'جاري التفعيل...' : 'تفعيل إشعارات الجهاز'}</span>
          </>
        )}
      </button>
    </div>
  );
}
