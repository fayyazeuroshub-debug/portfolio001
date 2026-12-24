import type { Metadata, Viewport } from 'next';
import { Fraunces, Inter, JetBrains_Mono, Manrope } from 'next/font/google';
import './globals.css';
import { site, siteUrl } from '@/data/site';

const display = Fraunces({ subsets: ['latin'], variable: '--font-display', weight: ['300', '400', '500'], style: ['normal', 'italic'] });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans' });
const nameFont = Manrope({ subsets: ['latin'], variable: '--font-name', weight: ['700', '800'] });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500'] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: site.title,
  description: site.description,
  alternates: { canonical: '/' },
  openGraph: { type: 'profile', url: '/', siteName: site.name, title: site.title, description: site.description, locale: site.locale },
  twitter: { card: 'summary_large_image', title: site.title, description: site.description },
  icons: { icon: '/favicon.svg', apple: { url: '/apple-icon', sizes: '180x180', type: 'image/png' } },
};

export const viewport: Viewport = { themeColor: '#f6f1e7', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning lang="en" className={`${display.variable} ${sans.variable} ${mono.variable} ${nameFont.variable}`}>
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
