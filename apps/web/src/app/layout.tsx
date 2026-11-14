import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans_Arabic } from 'next/font/google';
import './globals.css';

const plex = IBM_Plex_Sans_Arabic({ subsets: ['latin', 'arabic'], weight: ['400', '500', '700'], variable: '--font-plex' });

export const metadata: Metadata = { title: 'Last Mile', description: 'Delivery tracking and follow-up' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#14294A' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={plex.variable}>
      <body>{children}</body>
    </html>
  );
}
