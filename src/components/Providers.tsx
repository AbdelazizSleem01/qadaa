'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from 'next-themes';
import { NotificationProvider } from './NotificationProvider';
import { PwaProvider } from './PwaRegister';
import { AppShell } from './AppShell';

const AUTH_PATHS = new Set(['/login', '/register', '/join']);

function ShellGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (AUTH_PATHS.has(pathname)) {
    return <>{children}</>;
  }
  return <AppShell>{children}</AppShell>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <PwaProvider>
          <NotificationProvider>
            <ShellGate>{children}</ShellGate>
          </NotificationProvider>
        </PwaProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
