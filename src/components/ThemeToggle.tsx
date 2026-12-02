'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { LuMoon, LuSun } from 'react-icons/lu';

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-9 w-9 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]" />
    );
  }

  const isDark = resolvedTheme === 'dark';

  const handleToggle = () => {
    const style = document.createElement('style');
    style.appendChild(
      document.createTextNode(
        '*, *::before, *::after { transition: none !important; }'
      )
    );
    document.head.appendChild(style);

    setTheme(isDark ? 'light' : 'dark');

    requestAnimationFrame(() => {
      void window.getComputedStyle(document.body).backgroundColor;
      requestAnimationFrame(() => {
        style.remove();
      });
    });
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
      title={isDark ? 'الوضع النهاري الهادئ' : 'الوضع الليلي المريح'}
      className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] transition hover:border-[var(--primary)] hover:text-[var(--primary)]"
    >
      {isDark ? <LuSun className="h-4 w-4" /> : <LuMoon className="h-4 w-4" />}
    </button>
  );
}
