import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/cairo';
import '@fontsource/b612-mono/700.css';
import './globals.css';
import { getT } from '@/lib/locale';
import { LocaleProvider } from '@/components/locale-provider';

export const metadata: Metadata = {
  title: { default: 'PlatePing — Your car. Connected.', template: '%s · PlatePing' },
  description: 'Reach the person behind a registered vehicle using only its license plate. No stickers, no QR codes.',
  metadataBase: new URL(process.env.BASE_URL ?? 'http://localhost:3000'),
  openGraph: { images: ['/brand/og-image.png'], siteName: 'PlatePing' },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: '#101828', width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dir } = await getT();
  return (
    <html lang={locale} dir={dir}>
      <head><script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} /></head>
      <body className="min-h-screen font-sans antialiased">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
