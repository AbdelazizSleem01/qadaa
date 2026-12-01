'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  LuCheck,
  LuInfo,
  LuRotateCcw,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';
import { toFriendlyArabicError } from '@/lib/errors';

type ToastVariant = 'success' | 'error' | 'info' | 'undoable';

interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  durationMs: number;
  onUndo?: () => Promise<void> | void;
  undoing?: boolean;
}

interface ToastApi {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  undoable: (
    title: string,
    description: string,
    onUndo: () => Promise<void> | void,
    durationMs?: number
  ) => void;
}

const NotificationContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error('useToast must be used within NotificationProvider');
  }
  return ctx;
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (item: Omit<ToastItem, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...item, id }]);

      const timer = setTimeout(() => {
        dismiss(id);
      }, item.durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  const handleUndoClick = async (toast: ToastItem) => {
    if (!toast.onUndo || toast.undoing) return;
    setToasts((prev) =>
      prev.map((t) => (t.id === toast.id ? { ...t, undoing: true } : t))
    );
    try {
      await toast.onUndo();
    } finally {
      dismiss(toast.id);
    }
  };

  const api = useMemo<ToastApi>(
    () => ({
      success: (title, description) =>
        pushToast({ variant: 'success', title, description, durationMs: 3600 }),
      error: (title, description) =>
        pushToast({
          variant: 'error',
          title,
          description: description
            ? toFriendlyArabicError(description)
            : undefined,
          durationMs: 4600,
        }),
      info: (title, description) =>
        pushToast({ variant: 'info', title, description, durationMs: 4000 }),
      undoable: (title, description, onUndo, durationMs = 6000) =>
        pushToast({
          variant: 'undoable',
          title,
          description,
          onUndo,
          durationMs,
        }),
    }),
    [pushToast]
  );

  return (
    <NotificationContext.Provider value={api}>
      {children}

      {/* Toast Stack: top-right */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-4 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col items-end gap-2 sm:top-5 sm:right-5"
      >
        {toasts.map((t) => {
          const isError = t.variant === 'error';
          const isInfo = t.variant === 'info';

          return (
            <div
              key={t.id}
              role="status"
              className="animate-toast-in pointer-events-auto relative w-full max-w-sm overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]/95 p-3.5 shadow-lg backdrop-blur-md"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isError
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : isInfo
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-[var(--primary-soft)] text-[var(--primary)]'
                  }`}
                >
                  {isError ? (
                    <LuTriangleAlert className="h-4 w-4" />
                  ) : isInfo ? (
                    <LuInfo className="h-4 w-4" />
                  ) : (
                    <LuCheck className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--text)]">
                    {t.title}
                  </p>
                  {t.description && (
                    <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                      {t.description}
                    </p>
                  )}
                </div>

                {t.variant === 'undoable' && t.onUndo && (
                  <button
                    type="button"
                    onClick={() => handleUndoClick(t)}
                    disabled={t.undoing}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--surface-muted)] px-2.5 py-1.5 text-xs font-bold text-[var(--primary)] transition hover:opacity-85 disabled:opacity-50"
                  >
                    <LuRotateCcw className="h-3.5 w-3.5" />
                    <span>{t.undoing ? '...' : 'تراجع'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  aria-label="إغلاق التنبيه"
                  className="shrink-0 rounded-lg p-1 text-[var(--text-muted)] transition hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                >
                  <LuX className="h-4 w-4" />
                </button>
              </div>

              <div
                style={{ animationDuration: `${t.durationMs}ms` }}
                className={`animate-toast-progress absolute inset-x-0 bottom-0 h-0.5 ${
                  isError
                    ? 'bg-rose-500'
                    : isInfo
                      ? 'bg-amber-500'
                      : 'bg-[var(--primary)]'
                }`}
              />
            </div>
          );
        })}
      </div>
    </NotificationContext.Provider>
  );
}
