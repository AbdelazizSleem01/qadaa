'use client';

import React from 'react';
import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from 'next-themes';
import { NotificationProvider } from './NotificationProvider';
import { PwaProvider } from './PwaRegister';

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
          <NotificationProvider>{children}</NotificationProvider>
        </PwaProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
