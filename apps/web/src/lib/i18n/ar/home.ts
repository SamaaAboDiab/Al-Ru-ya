import { formatNumber } from '../format';

export const home = {
  nextVisit: 'الزيارة القادمة',
  familyVisits: 'مواعيد الأبناء القادمة',
  upcomingCount: (n: number) => (n === 1 ? 'موعد واحد' : `${formatNumber(n, 'ar')} مواعيد`),
  noFamilyVisits: 'لا توجد مواعيد قادمة مسجّلة لأيّ من الأبناء.',
  today: 'اليوم',
  tomorrow: 'غدًا',
  noUpcoming: 'لا توجد زيارات قادمة مسجّلة.',
  toConfirm: (n: number) => (n === 1 ? 'زيارة بانتظار تأكيدك' : `${formatNumber(n, 'ar')} زيارات بانتظار تأكيدك`),
  withParent: (name: string) => `مع ${name}`,
  dayProgress: (done: number, total: number) => `اليوم: ${formatNumber(done, 'ar')} من ${formatNumber(total, 'ar')}`,
  unreadMessages: (n: number) => (n === 1 ? 'رسالة جديدة' : `${formatNumber(n, 'ar')} رسائل جديدة`),
};
