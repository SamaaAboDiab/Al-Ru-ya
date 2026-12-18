'use client';

import { Printer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ChildGender, Locale, Role, VisitDTO } from '@ruya/shared';
import { dictionaries, formatDate, formatDateTime, formatNumber } from '@/lib/i18n';
import { reasonText, timeRange } from './VisitList';

export function VisitReportButton({
  locale,
  childName,
  childGender,
  visits,
}: {
  locale: Locale;
  childName: string;
  childGender?: ChildGender;
  visits: VisitDTO[];
}) {
  const [portalReady, setPortalReady] = useState(false);
  const t = dictionaries[locale];
  const v = t.visits;

  useEffect(() => setPortalReady(true), []);

  const roleName = (role: Role) => (role === 'child' ? t.parent.childLabel(childGender) : t.fields[role]);
  const report = (
    <section className="visit-print-report" dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale}>
      <header className="visit-report-header">
        <h1>{v.reportTitle}</h1>
        <p>
          {v.reportChild}: <strong>{childName}</strong>
        </p>
        <p>{v.reportVisitCount(formatNumber(visits.length, locale))}</p>
        <p>{v.reportGenerated(formatDate(new Date().toISOString().slice(0, 10), locale))}</p>
      </header>
      {visits.map((visit, index) => {
        const reason = reasonText(visit, locale);
        return (
          <article className="visit-report-entry" key={visit.id}>
            <header className="visit-report-entry-head">
              <h2>
                {formatDate(visit.date, locale)} · {timeRange(visit, locale)}
              </h2>
              <span>{v.statuses[visit.status]}</span>
            </header>
            <dl className="visit-report-details">
              <div>
                <dt>{v.visitWith}</dt>
                <dd>
                  {visit.parent.name} ({t.fields[visit.parent.role]})
                </dd>
              </div>
              <div>
                <dt>{v.modeLabel}</dt>
                <dd>{visit.mode === 'video' ? v.video : v.inPerson}</dd>
              </div>
              {visit.location && (
                <div>
                  <dt>{v.locationLabel}</dt>
                  <dd>{visit.location}</dd>
                </div>
              )}
              {reason && (
                <div>
                  <dt>{v.reason}</dt>
                  <dd>{reason}</dd>
                </div>
              )}
            </dl>

            <section className="visit-report-log">
              <h3>{v.history}</h3>
              {visit.history.length ? (
                <ol>
                  {visit.history.map((entry, entryIndex) => (
                    <li key={`${entry.at}-${entryIndex}`}>
                      <strong>{v.actions[entry.action]}</strong>
                      {' — '}
                      {v.by(entry.byName)} ({roleName(entry.byRole)})
                      {' · '}
                      {formatDateTime(entry.at, locale)}
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{v.noReportHistory}</p>
              )}
            </section>

            <section className="visit-report-log">
              <h3>{v.handoffs.title}</h3>
              {visit.handoffs.length ? (
                <ol>
                  {visit.handoffs.map((entry, entryIndex) => (
                    <li key={`${entry.at}-${entryIndex}`}>
                      <strong>{v.handoffs[entry.action]}</strong>
                      {' — '}
                      {v.by(entry.byName)} ({roleName(entry.byRole)})
                      {' · '}
                      {formatDateTime(entry.at, locale)}
                      {entry.note && <> · {v.noteLabel}: {entry.note}</>}
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{v.handoffs.empty}</p>
              )}
            </section>
          </article>
        );
      })}
    </section>
  );

  return (
    <>
      <button type="button" className="btn btn-secondary visit-report-button" onClick={() => window.print()}>
        <Printer size={18} aria-hidden />
        {v.printReport}
      </button>
      {portalReady && createPortal(report, document.body)}
    </>
  );
}
