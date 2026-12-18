import { ChevronDown, Clock, MapPin, Video } from 'lucide-react';
import Link from 'next/link';
import type { Locale, VisitDTO } from '@ruya/shared';
import { Avatar } from '@/components/Avatar';
import { dictionaries, formatDateParts, formatDayLong, formatNumber, formatTime } from '@/lib/i18n';
import { VisitStatusChip } from './VisitStatusChip';

export function timeRange(v: Pick<VisitDTO, 'startTime' | 'endTime'>, locale: Locale) {
  return v.endTime ? `${formatTime(v.startTime, locale)} – ${formatTime(v.endTime, locale)}` : formatTime(v.startTime, locale);
}

export function reasonText(v: Pick<VisitDTO, 'cancelReason'>, locale: Locale) {
  const r = v.cancelReason;
  if (!r) return null;
  const label = r.code ? dictionaries[locale].visits.reasons[r.code] : null;
  return [label, r.note].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
}

/** US-13: show the two latest visits first; older visits remain available in the archive. */
export function VisitList({ locale, visits, basePath }: { locale: Locale; visits: VisitDTO[]; basePath: string }) {
  const t = dictionaries[locale];
  const newestFirst = [...visits].sort((a, b) => {
    const first = `${a.date} ${a.startTime}`;
    const second = `${b.date} ${b.startTime}`;
    return first < second ? 1 : first > second ? -1 : 0;
  });
  const latest = newestFirst.slice(0, 2);
  const archived = newestFirst.slice(2);

  return (
    <div className="visit-groups">
      {latest.length > 0 && (
        <section className="visit-recent">
          <h2 className="section-title visit-group-title">{t.visits.latestVisits}</h2>
          <VisitCards locale={locale} visits={latest} basePath={basePath} />
        </section>
      )}
      {archived.length > 0 && (
        <details className="visit-history">
          <summary className="visit-history-summary">
            <span>{t.visits.visitArchive}</span>
            <span className="visit-history-trailing">
              <span className="visit-history-count">{formatNumber(archived.length, locale)}</span>
              <ChevronDown className="visit-history-chevron" size={18} aria-hidden />
            </span>
          </summary>
          <div className="visit-history-items">
            <VisitCards locale={locale} visits={archived} basePath={basePath} />
          </div>
        </details>
      )}
    </div>
  );
}

function VisitCards({ locale, visits, basePath }: { locale: Locale; visits: VisitDTO[]; basePath: string }) {
  const t = dictionaries[locale];
  return (
    <ul className="visit-list">
      {visits.map((v) => {
        const reason = reasonText(v, locale);
        const date = formatDateParts(v.date, locale);
        const ModeIcon = v.mode === 'video' ? Video : MapPin;
        const modeLabel = v.mode === 'video' ? t.visits.video : t.visits.inPerson;
        return (
          <li key={v.id}>
            <Link href={`${basePath}/${v.id}`} className="visit-card" data-status={v.status}>
              {/* A calendar leaf: the date is what people scan for, so it leads. */}
              <span className="visit-leaf" aria-hidden>
                <span className="visit-leaf-day display">{date.day}</span>
                <span className="visit-leaf-month">{date.month}</span>
              </span>
              <span className="visit-card-body">
                <span className="visit-card-top">
                  <strong className="visit-card-weekday">{date.weekday}</strong>
                  <span className="visit-card-top-actions">
                    <VisitStatusChip locale={locale} status={v.status} />
                  </span>
                </span>
                <span className="visit-card-details">
                  <span className="visit-card-detail">
                    <span className="visit-card-detail-icon">
                      <Clock size={17} aria-hidden />
                    </span>
                    <span className="visit-card-detail-copy">
                      <span className="visit-card-detail-label">{t.visits.time}</span>
                      <strong className="visit-card-detail-value">{timeRange(v, locale)}</strong>
                    </span>
                  </span>
                  <span className="visit-card-detail">
                    <span className="visit-mode-icon" data-mode={v.mode} aria-hidden="true">
                      <ModeIcon size={17} strokeWidth={2.1} />
                    </span>
                    <span className="visit-card-detail-copy">
                      <span className="visit-card-detail-label">{t.visits.modeLabel}</span>
                      <strong className="visit-card-detail-value">{modeLabel}</strong>
                    </span>
                  </span>
                  <span className="visit-card-detail">
                    <Avatar name={v.parent.name} id={v.parent.id} photo={v.parent.photoUrl} size="sm" />
                    <span className="visit-card-detail-copy">
                      <span className="visit-card-detail-label">{t.visits.visitWith}</span>
                      <strong className="visit-card-detail-value">
                        <bdi>{v.parent.name}</bdi> <span className="visit-card-parent-role">({t.fields[v.parent.role]})</span>
                      </strong>
                    </span>
                  </span>
                </span>
                {reason && (
                  <span className="visit-card-reason">
                    <strong>{t.visits.reason}:</strong> <bdi>{reason}</bdi>
                  </span>
                )}
              </span>
              <span className="visually-hidden">{formatDayLong(v.date, locale)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
