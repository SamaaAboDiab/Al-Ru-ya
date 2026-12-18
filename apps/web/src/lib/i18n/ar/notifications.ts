import { formatNumber } from '../format';

export const notifications = {
  title: 'الإشعارات',
  subtitle: 'كل ما حدث بشأن الزيارات.',
  open: 'الإشعارات',
  unread: (n: number) => `${formatNumber(n, 'ar')} جديد`,
  markAll: 'علّم الكل كمقروء',
  empty: 'لا توجد إشعارات حتى الآن.',
  visit_logged: 'سُجّلت زيارة جديدة',
  visit_confirmed: 'تأكّدت الزيارة',
  visit_cancelled: 'تعذّرت الزيارة',
  visit_reminder: 'تذكير بزيارة قريبة',
  body: {
    visit_logged: (actor: string, when: string) => `سُجّلت زيارة ${when} من حساب ${actor}.`,
    visit_confirmed: (actor: string, when: string) => `تأكّدت زيارة ${when} من حساب ${actor}.`,
    visit_cancelled: (actor: string, when: string) => `أُلغيت زيارة ${when} من حساب ${actor}.`,
    visit_reminder: (actor: string, when: string) => `زيارة ${when} مع ${actor} قربت.`,
  },
  when: (date: string, time: string) => `${date}، الساعة ${time}`,
};
