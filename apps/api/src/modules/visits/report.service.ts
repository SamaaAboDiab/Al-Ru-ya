import type { VisitDTO } from '@ruya/shared';
import type { AuthUser } from '../../middlewares/auth';
import { findAccessibleChild } from '../children/children.service';
import { listCallSessionsForChild, type CallReportRow } from './callSessions.service';
import type { ReportLocale } from './report.labels';
import { listVisits } from './visits.service';

export interface ReportData {
  childName: string;
  locale: ReportLocale;
  generatedAt: Date;
  visits: VisitDTO[];
  calls: CallReportRow[];
}

/** Everything a person linked to the child may see, as one PDF: visits, change log, handoffs, calls. */
export async function buildVisitReport(user: AuthUser, childId: string, locale: ReportLocale, now = new Date()) {
  const child = await findAccessibleChild(user, childId);
  const [visits, calls] = await Promise.all([
    listVisits(user, childId, now, { limit: 200 }),
    listCallSessionsForChild(user, childId),
  ]);
  // Oldest first reads like a log.
  visits.sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  // Loaded on demand: the PDF library does heavy work at import time and must not be able to stop the whole API from starting.
  const { renderReportPdf } = await import('./report.pdf');
  return renderReportPdf({ childName: child.name, locale, generatedAt: now, visits, calls });
}
