import type { CancelReason, Role, VisitAction, VisitHandoffAction, VisitStatus } from '@ruya/shared';

export type ReportLocale = 'ar' | 'en';

export interface ReportLabels {
  title: string;
  child: string;
  count: (n: string) => string;
  generated: (date: string) => string;
  visitWith: string;
  mode: string;
  inPerson: string;
  video: string;
  location: string;
  reason: string;
  history: string;
  noHistory: string;
  handoffs: string;
  noHandoffs: string;
  note: string;
  confirmedBy: (name: string) => string;
  calls: string;
  noCalls: string;
  callAudio: string;
  callVideo: string;
  joined: string;
  left: string;
  duration: string;
  notLeft: string;
  serverRecorded: string;
  appReported: string;
  callsNotice: string;
  by: (name: string) => string;
  minutes: (n: string) => string;
  page: string;
  of: string;
  empty: string;
  statuses: Record<VisitStatus, string>;
  reasons: Record<CancelReason, string>;
  actions: Record<VisitAction, string>;
  handoffActions: Record<VisitHandoffAction, string>;
  roles: Record<Role, string>;
}

const ar: ReportLabels = {
  title: 'تقرير الزيارات وسجلها',
  child: 'الابن أو الابنة',
  count: (n) => `عدد الزيارات: ${n}`,
  generated: (d) => `تاريخ إصدار التقرير: ${d}`,
  visitWith: 'الزيارة مع',
  mode: 'نوع الزيارة',
  inPerson: 'زيارة حضورية',
  video: 'مكالمة فيديو',
  location: 'مكان التسليم المتفق عليه',
  reason: 'السبب',
  history: 'سجل التغييرات',
  noHistory: 'لا يوجد سجل تغييرات لهذه الزيارة',
  handoffs: 'تسليم واستلام الطفل',
  noHandoffs: 'لم يُسجّل استلام أو تسليم',
  note: 'ملاحظة',
  confirmedBy: (n) => `تأكيد من ${n}`,
  calls: 'سجل المكالمات',
  noCalls: 'لا توجد مكالمات مسجلة لهذه الزيارة',
  callAudio: 'صوت',
  callVideo: 'فيديو',
  joined: 'الدخول',
  left: 'الخروج',
  duration: 'المدة',
  notLeft: 'لم يُسجّل وقت الخروج',
  serverRecorded: 'مسجّل من السيرفر',
  appReported: 'مُبلَّغ من التطبيق',
  callsNotice:
    'أوقات المكالمات المُبلَّغة من التطبيق سجل تشغيلي وليست دليلًا لا يقبل التعديل؛ قد يغيب وقت الخروج عند إغلاق المتصفح فجأة',
  by: (n) => `من ${n}`,
  minutes: (n) => `${n} دقيقة`,
  page: 'صفحة',
  of: 'من',
  empty: 'لا توجد زيارات لعرضها.',
  statuses: { upcoming: 'قادمة', pending: 'في انتظار التأكيد', confirmed: 'مؤكدة', cancelled: 'ملغاة' },
  reasons: { sick: 'مرض', work: 'العمل', travel: 'سفر', emergency: 'ظرف طارئ', other: 'سبب آخر' },
  actions: { created: 'سُجّلت', edited: 'عُدّلت', confirmed: 'تأكّدت', cancelled: 'أُلغيت' },
  handoffActions: { picked_up: 'استلم الطفل', dropped_off: 'سلّم الطفل' },
  roles: { mother: 'الأم', father: 'الأب', child: 'الابن/الابنة' },
};

const en: ReportLabels = {
  title: 'Visits and call log report',
  child: 'Child',
  count: (n) => `Visits: ${n}`,
  generated: (d) => `Report issued: ${d}`,
  visitWith: 'Visit with',
  mode: 'Visit type',
  inPerson: 'In person',
  video: 'Video call',
  location: 'Agreed handoff place',
  reason: 'Reason',
  history: 'Change log',
  noHistory: 'No changes logged for this visit',
  handoffs: 'Handoffs',
  noHandoffs: 'No pickup or drop-off recorded',
  note: 'Note',
  confirmedBy: (n) => `confirmed by ${n}`,
  calls: 'Call log',
  noCalls: 'No calls recorded for this visit',
  callAudio: 'Audio',
  callVideo: 'Video',
  joined: 'Joined',
  left: 'Left',
  duration: 'Duration',
  notLeft: 'Leave time not recorded',
  serverRecorded: 'Server-recorded',
  appReported: 'App-reported',
  callsNotice:
    'Call times reported by the app are an operational log, not tamper-proof evidence; the leave time can be missing if the browser was closed suddenly',
  by: (n) => `by ${n}`,
  minutes: (n) => `${n} min`,
  page: 'Page',
  of: 'of',
  empty: 'No visits to show.',
  statuses: { upcoming: 'Upcoming', pending: 'Awaiting confirmation', confirmed: 'Confirmed', cancelled: 'Cancelled' },
  reasons: { sick: 'Illness', work: 'Work', travel: 'Travel', emergency: 'Emergency', other: 'Other' },
  actions: { created: 'Logged', edited: 'Edited', confirmed: 'Confirmed', cancelled: 'Cancelled' },
  handoffActions: { picked_up: 'Picked up the child', dropped_off: 'Dropped off the child' },
  roles: { mother: 'Mother', father: 'Father', child: 'Child' },
};

export const reportLabels: Record<ReportLocale, ReportLabels> = { ar, en };
export const resolveReportLocale = (value: unknown): ReportLocale => (value === 'en' ? 'en' : 'ar');
