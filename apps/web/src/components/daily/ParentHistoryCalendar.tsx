import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ChildDTO, Locale } from '@ruya/shared';
import { Avatar } from '@/components/Avatar';
import { dictionaries, formatNumber } from '@/lib/i18n';

type Props = {
  locale: Locale;
  children: ChildDTO[];
  childId: string;
  month: string;
  today: string;
  dates: { date: string; count: number }[];
};

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export function ParentHistoryCalendar({ locale, children, childId, month, today, dates }: Props) {
  const t = dictionaries[locale];
  const [year, monthIndex] = month.split('-').map(Number);
  const tag = locale === 'ar' ? 'ar-EG' : 'en-GB';
  const monthLabel = new Intl.DateTimeFormat(tag, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, monthIndex - 1, 1)),
  );
  const weekdayLabels = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(tag, { weekday: locale === 'ar' ? 'narrow' : 'short', timeZone: 'UTC' }).format(
      new Date(Date.UTC(2000, 0, 1 + i)),
    ),
  );
  const days = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();
  const offset = (new Date(Date.UTC(year, monthIndex - 1, 1)).getUTCDay() + 1) % 7;
  const previousDate = new Date(Date.UTC(year, monthIndex - 2, 1));
  const nextDate = new Date(Date.UTC(year, monthIndex, 1));
  const previousMonth = `${previousDate.getUTCFullYear()}-${pad(previousDate.getUTCMonth() + 1)}`;
  const nextMonth = `${nextDate.getUTCFullYear()}-${pad(nextDate.getUTCMonth() + 1)}`;
  const hasNext = nextMonth <= today.slice(0, 7);
  const href = (id: string, m: string) => `/?historyChild=${encodeURIComponent(id)}&historyMonth=${m}`;
  const counts = new Map(dates.map((entry) => [entry.date, entry.count]));

  return (
    <section className="card parent-history-card" aria-label={t.day.historyTitle}>
      <div className="parent-history-title">
        <span className="parent-history-icon"><CalendarDays size={20} aria-hidden /></span>
        <div>
          <h2 className="section-title">{t.day.historyTitle}</h2>
          <p className="muted">{t.day.historyHint}</p>
        </div>
      </div>

      {children.length > 1 && <div className="parent-history-controls" role="group" aria-label={t.nav.myChildren}>
        {children.map((child) => (
          <Link key={child.id} href={href(child.id, month)} className="parent-history-child" aria-current={child.id === childId ? 'true' : undefined} data-selected={child.id === childId || undefined}>
            <Avatar name={child.name} id={child.id} photo={child.photoUrl} size="sm" />
            {child.name}
          </Link>
        ))}
      </div>}

      <div className="calendar-head parent-history-month">
        <Link className="icon-btn icon-btn-sm" href={href(childId, previousMonth)} aria-label={t.fields.prevMonth}>
          <ChevronLeft size={18} aria-hidden className="rtl-flip" />
        </Link>
        <div className="parent-history-month-label"><strong className="display">{monthLabel}</strong><span>{formatNumber(dates.filter((entry) => entry.count > 0).length, locale)} {t.day.daysWithLog}</span></div>
        {hasNext ? <Link className="icon-btn icon-btn-sm" href={href(childId, nextMonth)} aria-label={t.fields.nextMonth}><ChevronRight size={18} aria-hidden className="rtl-flip" /></Link> : <span className="icon-btn icon-btn-sm" aria-hidden data-disabled><ChevronRight size={18} /></span>}
      </div>

      <div className="parent-history-grid" role="grid" aria-label={monthLabel}>
        {weekdayLabels.map((label, index) => <span key={`${index}-${label}`} className="calendar-weekday" role="columnheader">{label}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`blank-${i}`} aria-hidden />)}
        {Array.from({ length: days }, (_, i) => {
          const date = iso(year, monthIndex - 1, i + 1);
          const future = date > today;
          const recorded = (counts.get(date) ?? 0) > 0;
          const selected = date === today;
          return future ? (
            <span key={date} className="parent-history-day" data-future="true">{formatNumber(i + 1, locale)}</span>
          ) : (
            <Link key={date} href={`/parent/children/${childId}/day?date=${date}`} className="parent-history-day" data-today={selected || undefined} data-has-log={recorded || undefined} aria-current={selected ? 'date' : undefined} aria-label={`${formatNumber(i + 1, locale)}${recorded ? `, ${t.day.hasLog}` : `, ${t.day.noLog}`}`}>
              <span>{formatNumber(i + 1, locale)}</span>{recorded && <span className="parent-history-dot" aria-hidden />}
            </Link>
          );
        })}
      </div>
      <div className="parent-history-legend"><span className="parent-history-legend-item"><span className="parent-history-dot" aria-hidden />{t.day.hasLog}</span><span className="parent-history-legend-item"><span className="parent-history-today-swatch" aria-hidden />{t.day.today}</span></div>
    </section>
  );
}
