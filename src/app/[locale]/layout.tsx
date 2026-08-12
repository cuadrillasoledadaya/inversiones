import { Fraunces, IBM_Plex_Mono, Inter } from 'next/font/google';

const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-display-loaded', display: 'swap' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono-loaded', display: 'swap' });
const inter = Inter({ subsets: ['latin'], variable: '--font-sans-loaded', display: 'swap' });

export function generateStaticParams() {
  return [{ locale: 'es' }];
}

export default function LocaleLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${fraunces.variable} ${mono.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
