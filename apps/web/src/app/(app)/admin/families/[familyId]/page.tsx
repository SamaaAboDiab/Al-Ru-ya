import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ArrowRight, CalendarClock, MapPin, Users, Video, Phone } from 'lucide-react';
import { ROLES } from '@ruya/shared';
import { VisitStatusChip } from '@/components/visits/VisitStatusChip';
import { dictionaries, formatDate, formatDateTime, formatNumber, formatTime } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { getAdminFamilyFile, getCurrentUser, getLocale } from '@/lib/server';

export default async function AdminFamilyFilePage({ params }: { params: Promise<{ familyId: string }> }) {
  const [{ familyId }, user, locale] = await Promise.all([params, getCurrentUser(), getLocale()]);
  if (!user) redirect('/login');
  if (!user.isAdmin) redirect(homeFor(user.role));

  const family = await getAdminFamilyFile(familyId);
  if (!family) notFound();

  const t = dictionaries[locale];
  return (
    <main id="main" className="page admin-page">
      <div className="page-head">
        <div>
          <h1 className="page-title">{t.admin.fileTitle}</h1>
          <p className="page-subtitle">
            {family.parents.map((parent) => parent.name).join(locale === 'ar' ? ' و' : ' & ')}
          </p>
        </div>
        <Link href="/admin" className="btn btn-secondary">
          <ArrowRight className={locale === 'ar' ? 'rtl-flip' : undefined} size={18} aria-hidden />
          {t.admin.back}
        </Link>
      </div>

      <section className="card admin-file-section">
        <div className="admin-file-heading">
          <Users size={20} aria-hidden />
          <h2 className="section-title">{t.admin.fileMembers}</h2>
          <span className="chip">{t.admin.memberAccounts(
            formatNumber(family.registeredAccounts, locale),
            formatNumber(family.totalMembers, locale),
          )}</span>
        </div>
        <div className="admin-member-grid">
          {family.parents.map((parent) => (
            <article className="admin-member" key={parent.id}>
              <strong>{parent.name}</strong>
              <span>{t.fields[parent.role]}</span>
              <a href={`mailto:${parent.email}`} dir="ltr">{parent.email}</a>
              <span className="chip chip-success">{t.admin.filesAccount}</span>
            </article>
          ))}
          {family.children.map((child) => (
            <article className="admin-member" key={child.id}>
              <strong>{child.name}</strong>
              <span>{t.fields.birthDate}: {formatDate(child.birthDate, locale)}</span>
              {child.account ? (
                <>
                  <a href={`mailto:${child.account.email}`} dir="ltr">{child.account.email}</a>
                  <span className="chip chip-success">{t.admin.filesAccount}</span>
                </>
              ) : (
                <span className="chip">{t.admin.noChildAccount}</span>
              )}
              {child.invitations.map((invitation) => (
                <span className={`chip ${invitation.status === 'pending' ? 'chip-warning' : ''}`} key={`${invitation.email}-${invitation.createdAt}`}>
                  {t.admin.invitation}: {invitation.email} · {t.admin.invitationStatuses[invitation.status]}
                </span>
              ))}
            </article>
          ))}
        </div>
      </section>

      <section className="admin-file-section admin-visits-section">
        <div className="admin-file-heading">
          <CalendarClock size={20} aria-hidden />
          <h2 className="section-title">{t.admin.visitsTitle}</h2>
          <span className="chip">{formatNumber(family.visits.length, locale)}</span>
        </div>
        {family.visits.length === 0 ? (
          <div className="card admin-empty">{t.admin.noVisits}</div>
        ) : (
          <ol className="admin-visit-list">
            {family.visits.map((visit) => (
              <li className="card admin-visit" key={visit.id}>
                <div className="admin-visit-head">
                  <div>
                    <h3>{visit.childName}</h3>
                    <p>{formatDate(visit.date, locale)} · {formatTime(visit.startTime, locale)}{visit.endTime ? ` – ${formatTime(visit.endTime, locale)}` : ''}</p>
                  </div>
                  <div className="admin-visit-badges">
                    <span className="chip">
                      {visit.mode === 'video' ? <Video size={14} aria-hidden /> : <Users size={14} aria-hidden />}
                      {visit.mode === 'video' ? t.admin.video : t.admin.inPerson}
                    </span>
                    <VisitStatusChip locale={locale} status={visit.status} />
                  </div>
                </div>

                <div className="admin-visit-meta">
                  <span>{t.visits.withWhom}: {visit.parentName}</span>
                  {visit.location && <span><MapPin size={15} aria-hidden /> {t.admin.location}: {visit.location}</span>}
                  <span>{t.admin.addedAt}: {formatDateTime(visit.createdAt, locale)}</span>
                  {visit.cancelReason?.note && <span>{t.admin.cancelReason}: {visit.cancelReason.note}</span>}
                </div>

                {visit.history.length > 0 && (
                  <div className="admin-event-block">
                    <h4>{t.admin.eventHistory}</h4>
                    <ul>
                      {visit.history.map((entry, index) => (
                        <li key={`${entry.action}-${entry.at}-${index}`}>
                          <span>{t.visits.actions[entry.action]} · {t.visits.by(entry.byName)}</span>
                          <time>{formatDateTime(entry.at, locale)}</time>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {visit.handoffs.length > 0 && (
                  <div className="admin-event-block">
                    <h4>{t.admin.handoffs}</h4>
                    <ul>
                      {visit.handoffs.map((entry, index) => (
                        <li key={`${entry.action}-${entry.at}-${index}`}>
                          <span>
                            {t.visits.handoffs[entry.action]} · {t.visits.by(entry.byName)}
                            {entry.note ? ` — ${entry.note}` : ''}
                          </span>
                          <time>{formatDateTime(entry.at, locale)}</time>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
        {family.videoVisits > 0 && <p className="admin-data-notice">{t.admin.callNotice}</p>}
      </section>

      <section className="admin-file-section">
        <div className="admin-file-heading">
          <Phone size={20} aria-hidden />
          <h2 className="section-title">{t.admin.callsTitle}</h2>
          <span className="chip">{formatNumber(family.calls.length, locale)}</span>
        </div>
        {family.calls.length === 0 ? (
          <div className="card admin-empty">{t.admin.noCalls}</div>
        ) : (
          <ol className="admin-call-list">
            {family.calls.map((call) => (
              <li className="admin-call" key={call.id}>
                <div>
                  <strong>{call.childName}</strong>
                  <span>
                    {t.admin.participant}: {call.participantName} (
                    {call.participantRole === ROLES.CHILD ? t.nav.child : t.fields[call.participantRole]})
                  </span>
                </div>
                <div>
                  <span className="chip">
                    {call.type === 'audio' ? t.visits.audioCall : t.visits.videoCallTitle}
                  </span>
                  <time>{formatDateTime(call.startedAt, locale)}</time>
                  {call.endedAt ? (
                    <span>{t.admin.duration(
                      formatNumber(Math.floor((call.durationSeconds ?? 0) / 60), locale),
                      formatNumber((call.durationSeconds ?? 0) % 60, locale),
                    )}</span>
                  ) : (
                    <span className="chip chip-warning">{t.admin.callStillActive}</span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        {family.calls.length > 0 && <p className="admin-data-notice">{t.admin.callsNotice}</p>}
      </section>
    </main>
  );
}
