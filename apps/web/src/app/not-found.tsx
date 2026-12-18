import { SearchX } from 'lucide-react';
import Link from 'next/link';
import { getLocale } from '@/lib/server';

export default async function NotFound() {
  const ar = (await getLocale()) !== 'en';
  return (
    <main id="main" className="page">
      <div className="empty-state">
        <span className="empty-icon" aria-hidden>
          <SearchX size={24} />
        </span>
        <h1 className="section-title">{ar ? 'الصفحة مش موجودة' : 'Page not found'}</h1>
        <p>{ar ? 'اللينك ده ممكن يكون اتغيّر أو اتمسح.' : 'This link may have changed or been removed.'}</p>
        <Link className="btn btn-primary" href="/">
          {ar ? 'الرئيسية' : 'Home'}
        </Link>
      </div>
    </main>
  );
}
