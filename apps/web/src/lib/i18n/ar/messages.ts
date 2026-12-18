import { formatNumber, type EncouragementId } from '../format';

export const messages = {
  open: 'الرسائل',
  myTitle: 'رسائلي',
  mySubtitle: 'محادثة خاصة مع كل واحد من والديك.',
  parentTitle: (child: string) => `رسائلك مع ${child}`,
  privateWith: (name: string) => `هذه المحادثة خاصة بك وبـ ${name}.`,
  privateParent: 'هذه المحادثة خاصة بك وبالطفل. لا يمكن لولي الأمر الآخر الاطلاع عليها.',
  placeholder: 'اكتب رسالة…',
  send: 'إرسال',
  empty: 'لا توجد رسائل هنا حتى الآن.',
  noMessages: 'لا توجد رسائل حتى الآن',
  you: 'أنت: ',
  unread: (n: number) => `${formatNumber(n, 'ar')} جديدة`,
  encourage: 'رسالة تشجيع سريعة',
  presets: [
    { id: 'great', text: 'أحسنت' },
    { id: 'proud', text: 'عاش' },
    { id: 'love', text: 'كل الحب' },
    { id: 'luck', text: 'يوم موفق' },
  ] as { id: EncouragementId; text: string }[],
  seen: 'تمت المشاهدة',
  sent: 'تم الإرسال',
  loadOlder: 'رسائل أقدم',
  noAccount: 'لا يوجد حساب دخول للطفل بعد. ستظهر رسائلك عند إنشاء الحساب.',
  sendHint: 'Enter للإرسال، وShift + Enter لسطر جديد',
};
