import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, Readex_Pro } from 'next/font/google';
import { THEME_STORAGE_KEY, dir } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/lib/server';
import './globals.css';

/** Body text: a humanist Arabic/Latin pair that stays readable at small sizes. */
const plex = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

/** Headings, names and numbers: a wide geometric face that gives the brand its voice. */
const readex = Readex_Pro({
  subsets: ['arabic', 'latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

/** Picks the saved theme, else the device setting, before the first paint so there is no flash. */
const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem('${THEME_STORAGE_KEY}')}catch(e){}if(t!=='light'&&t!=='dark'){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t})()`;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDictionary();
  return {
    title: t.appName,
    description: t.tagline,
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [
        { url: '/icon.svg', type: 'image/svg+xml' },
        { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      ],
      shortcut: '/icon.svg',
      apple: '/apple-touch-icon.png',
    },
    appleWebApp: { capable: true, title: t.appName, statusBarStyle: 'default' },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      dir={dir(locale)}
      className={`${plex.variable} ${readex.variable}`}
      // The theme script below sets data-theme before first paint, so the server markup differs by design.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          {locale === 'en' ? 'Skip to main content' : 'تخطّي إلى المحتوى'}
        </a>
        {children}
      </body>
    </html>
  );
}
