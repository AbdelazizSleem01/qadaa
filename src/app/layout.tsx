import type { Metadata, Viewport } from 'next';
import { Cairo } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';

const cairo = Cairo({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-cairo',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'قضاء — متابعة الصلوات الفائتة',
  description:
    'تطبيق هادئ للشباب لمتابعة قضاء الصلوات الفائتة مع ترتيب أسبوعي لايف ونظام نقاط وتحفيز.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'قضاء',
  },
  icons: {
    icon: '/icons/logo.png',
    apple: '/icons/logo.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1E6F5C' },
    { media: '(prefers-color-scheme: dark)', color: '#0D1519' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body className={`${cairo.variable} spiritual-bg min-h-screen antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
