import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowUpLeft, Users, UserRound, Baby, CalendarDays, Video, Phone } from 'lucide-react';
import { dictionaries, formatDate, formatNumber } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { getAdminDashboard, getCurrentUser, getLocale } from '@/lib/server';

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const [user, locale, query] = await Promise.all([getCurrentUser(), getLocale(), searchParams]);
  if (!user) redirect('/login');
  if (!user.isAdmin) redirect(homeFor(user.role));

  const t = dictionaries[locale];
  const requestedPage = Number.parseInt(query.page ?? '1', 10);
  const dashboard = await getAdminDashboard(Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1);
  const metrics = dashboard?.metrics;

  return (
    <main id="main" className="page admin-page">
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
        <ul className="admin-family-grid">
          {dashboard.families.map((family) => (
            <li className="card admin-family-card" key={family.id}>
              <div className="admin-family-card-head">
                <div>
                  <h3>{family.parents.map((parent) => parent.name).join(locale === 'ar' ? ' و' : ' & ') || t.admin.fileTitle}</h3>
                  <p>{t.admin.memberAccounts(formatNumber(family.registeredAccounts, locale), formatNumber(family.totalMembers, locale))}</p>
                </div>
                <span className="admin-family-icon"><Users size={20} aria-hidden /></span>
              </div>
              <div className="admin-family-meta">
                <span>{t.admin.childrenLabel}: {family.children.map((child) => child.name).join(locale === 'ar' ? '، ' : ', ')}</span>
                <span>{t.visits.open}: {formatNumber(family.visits, locale)}</span>
                <span>{t.admin.metrics.calls}: {formatNumber(family.calls, locale)}</span>
                {family.pendingInvitations > 0 && (
                  <span className="chip chip-warning">
                    {t.admin.pendingInvitations(formatNumber(family.pendingInvitations, locale))}
                  </span>
                )}
                {family.latestVisitAt && (
                  <span>{t.admin.latestVisit}: {formatDate(family.latestVisitAt.slice(0, 10), locale)}</span>
                )}
              </div>
              <Link href={`/admin/families/${encodeURIComponent(family.id)}`} className="btn btn-secondary admin-family-link">
                {t.admin.openFile}
                <ArrowUpLeft size={17} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {dashboard && dashboard.pagination.pages > 1 && (
        <nav className="admin-pagination" aria-label={t.admin.familiesTitle}>
          {dashboard.pagination.page > 1 && (
            <Link className="btn btn-secondary" href={`/admin?page=${dashboard.pagination.page - 1}`} rel="prev">
              {locale === 'ar' ? 'السابق' : 'Previous'}
            </Link>
          )}
          <span>
            {formatNumber(dashboard.pagination.page, locale)} / {formatNumber(dashboard.pagination.pages, locale)}
          </span>
          {dashboard.pagination.page < dashboard.pagination.pages && (
            <Link className="btn btn-secondary" href={`/admin?page=${dashboard.pagination.page + 1}`} rel="next">
              {locale === 'ar' ? 'التالي' : 'Next'}
            </Link>
          )}
        </nav>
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
