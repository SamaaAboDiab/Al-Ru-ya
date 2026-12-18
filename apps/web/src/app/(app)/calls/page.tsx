import Link from 'next/link';
import { Phone, Video } from 'lucide-react';
import { ROLES, type ChildDTO, type VisitDTO } from '@ruya/shared';
import { VisitStatusChip } from '@/components/visits/VisitStatusChip';
import { dictionaries, formatDayLong } from '@/lib/i18n';
import { todayIn } from '@ruya/shared';
import { getCurrentUser, getLocale, getMyChildren, getVisits } from '@/lib/server';
import { timeRange } from '@/components/visits/VisitList';

type CallRow = { visit: VisitDTO; child?: ChildDTO; href: string };

export default async function VideoCallsPage() {
  const [user, locale] = await Promise.all([getCurrentUser(), getLocale()]);
  if (!user) return null;

  const children = user.role === ROLES.CHILD
    ? []
    : (await getMyChildren()) ?? [];
  const rows: CallRow[] = [];

  if (user.role === ROLES.CHILD && user.childId) {
    const visits = (await getVisits(user.childId)) ?? [];
    for (const visit of visits) {
      if (visit.mode === 'video' && visit.status !== 'cancelled' && visit.date >= todayIn()) {
        rows.push({ visit, href: `/child/visits/${visit.id}/call` });
      }
    }
  } else {
    const groups = await Promise.all(children.map(async (child) => ({ child, visits: (await getVisits(child.id)) ?? [] })));
    for (const { child, visits } of groups) {
      for (const visit of visits) {
        if (
          visit.mode === 'video' &&
          visit.status !== 'cancelled' &&
          visit.date >= todayIn() &&
          visit.parent.id === user.id
        ) {
          rows.push({ visit, child, href: `/parent/children/${child.id}/visits/${visit.id}/call` });
        }
      }
    }
  }

  rows.sort((a, b) => `${a.visit.date} ${a.visit.startTime}`.localeCompare(`${b.visit.date} ${b.visit.startTime}`));
  const t = dictionaries[locale];
  const emptyHref = user.role === ROLES.CHILD ? '/child/visits' : '/parent';

  return (
    <main id="main" className="page video-calls-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t.visits.videoCallsTitle}</h1>
          <p className="page-subtitle">{t.visits.videoCallsSubtitle}</p>
        </div>
      </div>

      {rows.length === 0 ? (
        <section className="card empty-state">
          <span className="empty-state-icon"><Video size={24} aria-hidden /></span>
          <p>{t.visits.noVideoCalls}</p>
          <Link href={emptyHref} className="btn btn-secondary">{user.role === ROLES.CHILD ? t.visits.myTitle : t.nav.home}</Link>
        </section>
      ) : (
        <div className="video-call-list">
          {rows.map(({ visit, child, href }) => (
            <article className="card video-call-card" key={visit.id}>
              <div className="video-call-card-info">
                <Video size={20} aria-hidden />
                <div>
                  <h2 className="section-title">{child?.name ?? t.visits.videoCallTitle}</h2>
                  <p>{formatDayLong(visit.date, locale)}</p>
                  <p>{timeRange(visit, locale)}</p>
                </div>
              </div>
              <div className="video-call-card-actions">
                <VisitStatusChip locale={locale} status={visit.status} />
                <div className="video-call-type-actions">
                  <Link href={`${href}?type=audio`} className="btn btn-secondary">
                    <Phone size={18} aria-hidden />
                    {t.visits.joinAudioCall}
                  </Link>
                  <Link href={`${href}?type=video`} className="btn btn-primary">
                    <Video size={18} aria-hidden />
                    {t.visits.joinVideoCall}
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
