import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ReactElement, type ReactNode } from 'react';
import { Document, Font, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { FAMILY_TIMEZONE, type VisitDTO } from '@ruya/shared';
import type { CallReportRow } from './callSessions.service';
import { reportLabels, type ReportLabels, type ReportLocale } from './report.labels';
import type { ReportData } from './report.service';

const FAMILY = 'PlexArabic';

/** The fonts ship with the API: next to the source in development, next to the bundle on Vercel. */
function fontDir() {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(here, '../../../assets/fonts'), join(here, 'assets/fonts'), join(process.cwd(), 'assets/fonts')];
  const found = candidates.find((dir) => existsSync(join(dir, 'IBMPlexSansArabic-Regular.ttf')));
  if (!found) throw new Error('Report fonts are missing');
  return found;
}

let fontsReady = false;
function registerFonts() {
  if (fontsReady) return;
  const dir = fontDir();
  const data = (file: string) => `data:font/ttf;base64,${readFileSync(join(dir, file)).toString('base64')}`;
  Font.register({
    family: FAMILY,
    fonts: [
      { src: data('IBMPlexSansArabic-Regular.ttf'), fontWeight: 400 },
      { src: data('IBMPlexSansArabic-Bold.ttf'), fontWeight: 700 },
    ],
  });
  // Never break Arabic words across lines.
  Font.registerHyphenationCallback((word) => [word]);
  fontsReady = true;
}

const styles = StyleSheet.create({
  page: { fontFamily: FAMILY, fontSize: 10, paddingTop: 36, paddingBottom: 48, paddingHorizontal: 36, color: '#1f2933' },
  title: { fontSize: 20, fontWeight: 700, marginBottom: 6 },
  meta: { fontSize: 10, color: '#52606d', marginBottom: 2 },
  rule: { borderBottomWidth: 1, borderBottomColor: '#cbd2d9', marginVertical: 10 },
  visit: { borderWidth: 1, borderColor: '#cbd2d9', borderRadius: 4, padding: 10, marginBottom: 10 },
  visitHead: { justifyContent: 'space-between', marginBottom: 6 },
  visitTitle: { fontSize: 12, fontWeight: 700 },
  status: { fontSize: 10, fontWeight: 700 },
  detail: { marginBottom: 2 },
  label: { fontWeight: 700 },
  section: { fontSize: 10.5, fontWeight: 700, marginTop: 8, marginBottom: 3 },
  line: { marginBottom: 2, lineHeight: 1.5 },
  muted: { color: '#7b8794' },
  notice: { fontSize: 8.5, color: '#7b8794', marginTop: 4 },
  footer: { position: 'absolute', bottom: 22, left: 36, right: 36, fontSize: 8.5, color: '#7b8794', textAlign: 'center' },
});

const numberFormat = (locale: ReportLocale) => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB');
const tag = (locale: ReportLocale) => (locale === 'ar' ? 'ar-EG' : 'en-GB');

export function formatReportDateTime(iso: string, locale: ReportLocale) {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: FAMILY_TIMEZONE,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function formatReportDate(isoDate: string, locale: ReportLocale) {
  return new Intl.DateTimeFormat(tag(locale), {
    timeZone: 'UTC',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

function hhmm(time: string, locale: ReportLocale) {
  const [hh, mm] = time.split(':').map(Number);
  return new Intl.DateTimeFormat(tag(locale), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).format(
    new Date(Date.UTC(2000, 0, 1, hh, mm)),
  );
}

export function callMinutes(call: Pick<CallReportRow, 'startedAt' | 'endedAt'>) {
  if (!call.endedAt) return null;
  const ms = new Date(call.endedAt).getTime() - new Date(call.startedAt).getTime();
  return ms >= 0 ? Math.max(1, Math.round(ms / 60000)) : null;
}

export async function renderReportPdf(data: ReportData): Promise<Buffer> {
  registerFonts();
  const rtl = data.locale === 'ar';
  const l: ReportLabels = reportLabels[data.locale];
  const align = { textAlign: rtl ? ('right' as const) : ('left' as const) };
  const row = { flexDirection: rtl ? ('row-reverse' as const) : ('row' as const) };
  const nf = numberFormat(data.locale);

  const T = (style: object | object[], children: ReactNode, extra: Record<string, unknown> = {}) =>
    h(Text, { style: [align, ...(Array.isArray(style) ? style : [style])], ...extra }, children);

  const callsByVisit = new Map<string, CallReportRow[]>();
  for (const call of data.calls) {
    const list = callsByVisit.get(call.visitId) ?? [];
    list.push(call);
    callsByVisit.set(call.visitId, list);
  }

  const roleName = (role: keyof ReportLabels['roles']) => l.roles[role];

  const visitBlock = (visit: VisitDTO): ReactElement => {
    const reason = visit.cancelReason
      ? [visit.cancelReason.code ? l.reasons[visit.cancelReason.code] : null, visit.cancelReason.note]
          .filter(Boolean)
          .join(rtl ? '، ' : ', ')
      : '';
    const calls = callsByVisit.get(visit.id) ?? [];
    const range = visit.endTime
      ? `${hhmm(visit.startTime, data.locale)} - ${hhmm(visit.endTime, data.locale)}`
      : hhmm(visit.startTime, data.locale);

    const detail = (label: string, value: string) =>
      T(styles.detail, [h(Text, { key: 'l', style: styles.label }, `${label}: `), value]);

    return h(
      View,
      { key: visit.id, style: styles.visit },
      h(
        View,
        { style: [styles.visitHead, row], wrap: false },
        T(styles.visitTitle, `${formatReportDate(visit.date, data.locale)} | ${range}`),
        T(styles.status, l.statuses[visit.status]),
      ),
      detail(l.visitWith, `${visit.parent.name} (${roleName(visit.parent.role)})`),
      detail(l.mode, visit.mode === 'video' ? l.video : l.inPerson),
      visit.location ? detail(l.location, visit.location) : null,
      reason ? detail(l.reason, reason) : null,

      T(styles.section, l.history),
      visit.history.length
        ? visit.history.map((e, i) =>
            T(
              styles.line,
              `${l.actions[e.action]} — ${l.by(e.byName)} (${roleName(e.byRole)}) | ${formatReportDateTime(e.at, data.locale)}`,
              { key: `h${i}` },
            ),
          )
        : T([styles.line, styles.muted], l.noHistory),

      T(styles.section, l.handoffs),
      visit.handoffs.length
        ? visit.handoffs.map((e, i) => {
            const ack = e.acknowledged ? ` | ${l.confirmedBy(e.acknowledged.byName)} (${formatReportDateTime(e.acknowledged.at, data.locale)})` : '';
            const note = e.note ? ` | ${l.note}: ${e.note}` : '';
            return T(
              styles.line,
              `${l.handoffActions[e.action]} — ${l.by(e.byName)} (${roleName(e.byRole)}) | ${formatReportDateTime(e.at, data.locale)}${note}${ack}`,
              { key: `f${i}` },
            );
          })
        : T([styles.line, styles.muted], l.noHandoffs),

      visit.mode === 'video' || calls.length ? T(styles.section, l.calls) : null,
      visit.mode === 'video' || calls.length
        ? calls.length
          ? calls.map((c, i) => {
              const mins = callMinutes(c);
              const parts = [
                `${c.type === 'audio' ? l.callAudio : l.callVideo} — ${c.participantName} (${roleName(c.participantRole)})`,
                `${l.joined}: ${formatReportDateTime(c.startedAt, data.locale)}`,
                c.endedAt ? `${l.left}: ${formatReportDateTime(c.endedAt, data.locale)}` : l.notLeft,
                mins !== null ? `${l.duration}: ${l.minutes(nf.format(mins))}` : null,
                c.source === 'server' ? l.serverRecorded : l.appReported,
              ].filter(Boolean);
              return T(styles.line, parts.join(' | '), { key: `c${i}` });
            })
          : T([styles.line, styles.muted], l.noCalls)
        : null,
    );
  };

  const hasClientCalls = data.calls.some((c) => c.source !== 'server');

  const doc = h(
    Document,
    { title: l.title, language: data.locale },
    h(
      Page,
      { size: 'A4', style: styles.page, wrap: true },
      T(styles.title, l.title),
      T(styles.meta, `${l.child}: ${data.childName}`),
      T(styles.meta, l.count(nf.format(data.visits.length))),
      T(styles.meta, l.generated(formatReportDateTime(data.generatedAt.toISOString(), data.locale))),
      h(View, { style: styles.rule }),
      data.visits.length ? data.visits.map(visitBlock) : T(styles.muted, l.empty),
      hasClientCalls ? T(styles.notice, l.callsNotice) : null,
      h(Text, {
        fixed: true,
        style: styles.footer,
        render: ({ pageNumber, totalPages }: { pageNumber: number; totalPages: number }) =>
          `${l.page} ${nf.format(pageNumber)} ${l.of} ${nf.format(totalPages)}`,
      }),
    ),
  );

  return renderToBuffer(doc as ReactElement<never>);
}
