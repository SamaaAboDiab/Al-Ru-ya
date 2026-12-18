import { redirect } from 'next/navigation';
import { Users, UserRound, Baby, CalendarDays, Video, Phone } from 'lucide-react';
import { dictionaries, formatNumber } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { getAdminDashboard, getCurrentUser, getLocale } from '@/lib/server';
import { AdminFamiliesList } from './AdminFamiliesList';

export default async function AdminDashboardPage() {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) redirect('/login');
  if (!user.isAdmin) redirect(homeFor(user.role));

  const t = dictionaries[locale];
  const dashboard = await getAdminDashboard();
  const metrics = dashboard?.metrics;

  return (
    <main className="page admin-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t.admin.title}</h1>
          <p className="page-subtitle">{t.admin.subtitle}</p>
        </div>
      </div>

      <p className="admin-data-notice">{t.admin.dataNotice}</p>

      {metrics ? (
        <section className="admin-metrics" aria-label={t.admin.title}>
          <Metric icon={<Users size={20} aria-hidden />} label={t.admin.metrics.families} value={metrics.families} locale={locale} />
          <Metric icon={<UserRound size={20} aria-hidden />} label={t.admin.metrics.accounts} value={metrics.accounts} locale={locale} />
          <Metric icon={<Baby size={20} aria-hidden />} label={t.admin.metrics.children} value={metrics.children} locale={locale} />
          <Metric icon={<UserRound size={20} aria-hidden />} label={t.admin.metrics.childAccounts} value={metrics.childAccounts} locale={locale} />
          <Metric icon={<CalendarDays size={20} aria-hidden />} label={t.admin.metrics.visits} value={metrics.visits} locale={locale} />
          <Metric icon={<Video size={20} aria-hidden />} label={t.admin.metrics.videoVisits} value={metrics.videoVisits} locale={locale} />
          <Metric icon={<Phone size={20} aria-hidden />} label={t.admin.metrics.calls} value={metrics.calls} locale={locale} />
        </section>
      ) : (
        <p className="admin-data-error" role="alert">{t.admin.loadError}</p>
      )}

      <div className="section-head admin-section-head">
        <h2 className="section-title">{t.admin.familiesTitle}</h2>
      </div>
      {!dashboard ? (
        <section className="card admin-empty" role="status">{t.admin.loadError}</section>
      ) : dashboard.families.length === 0 ? (
        <section className="card admin-empty">{t.admin.noFamilies}</section>
      ) : (
        <AdminFamiliesList families={dashboard.families} locale={locale} />
      )}
    </main>
  );
}

function Metric({
  icon,
  label,
  value,
  locale,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  locale: 'ar' | 'en';
}) {
  return (
    <article className="card admin-metric">
      <span className="admin-metric-icon">{icon}</span>
      <span className="admin-metric-label">{label}</span>
      <strong className="admin-metric-value">{formatNumber(value, locale)}</strong>
    </article>
  );
}
