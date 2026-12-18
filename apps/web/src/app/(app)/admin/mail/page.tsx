import Link from 'next/link';
import { redirect } from 'next/navigation';
import { dictionaries } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { getAdminMailSettings, getAdminMailStatus, getCurrentUser, getLocale } from '@/lib/server';
import { AdminMailForm } from './AdminMailForm';

export default async function AdminMailPage() {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) redirect('/login');
  if (!user.isAdmin) redirect(homeFor(user.role));

  const t = dictionaries[locale];
  const [settings, status] = await Promise.all([getAdminMailSettings(), getAdminMailStatus()]);

  return (
    <main id="main" className="page admin-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t.admin.mail.title}</h1>
          <p className="page-subtitle">{t.admin.mail.subtitle}</p>
        </div>
        <Link className="btn btn-secondary" href="/admin">
          {t.admin.back}
        </Link>
      </div>
      {settings && status ? (
        <AdminMailForm initial={settings} status={status} locale={locale} />
      ) : (
        <p className="admin-data-error" role="alert">{t.admin.loadError}</p>
      )}
    </main>
  );
}
