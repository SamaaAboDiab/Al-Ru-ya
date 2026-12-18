'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';

const copy = {
  ar: { title: 'حصلت مشكلة', body: 'ما قدرناش نحمّل الصفحة. جرّب تاني، ولو المشكلة فضلت ارجع بعد شوية.', retry: 'حاول مرة أخرى', home: 'الرئيسية' },
  en: { title: 'Something went wrong', body: "We couldn't load this page. Try again, and if it keeps happening come back in a little while.", retry: 'Try again', home: 'Home' },
} as const;

/** Friendly full-page failure state with a retry. The language follows the page, since boundaries can't read cookies. */
export function ErrorPanel({ retry, digest }: { retry?: () => void; digest?: string }) {
  const [locale, setLocale] = useState<'ar' | 'en'>('ar');
  useEffect(() => {
    setLocale(document.documentElement.lang === 'en' ? 'en' : 'ar');
  }, []);
  const t = copy[locale];

  return (
    <main id="main" className="page">
      <div className="empty-state" role="alert">
        <span className="empty-icon" aria-hidden>
          <AlertTriangle size={24} />
        </span>
        <h1 className="section-title">{t.title}</h1>
        <p>{t.body}</p>
        {digest && (
          <p className="muted ltr">
            <small>#{digest}</small>
          </p>
        )}
        <div className="dialog-actions">
          {retry && (
            <button type="button" className="btn btn-primary" onClick={() => retry()}>
              {t.retry}
            </button>
          )}
          <a className="btn btn-secondary" href="/">
            {t.home}
          </a>
        </div>
      </div>
    </main>
  );
}
