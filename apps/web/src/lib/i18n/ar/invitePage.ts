export const invitePage = {
  title: (inviter: string, child: string) => `يدعوك ${inviter} لمتابعة ${child}`,
  body: 'بعد قبول الدعوة، يمكنك متابعة جدول الطفل ويومياته وزياراته من حسابك.',
  sentTo: 'الدعوة مبعوتة لـ',
  validUntil: 'صالحة حتى',
  accept: 'اقبل الدعوة',
  createAccount: 'إنشاء حساب بهذا البريد الإلكتروني',
  signIn: 'لدي حساب، سأُسجّل الدخول',
  wrongAccount: (current: string, invited: string) =>
    `أنت مسجّل الدخول بالبريد ${current}، بينما أُرسلت الدعوة إلى ${invited}. سجّل الخروج، ثم سجّل الدخول باستخدام البريد الذي استقبل الدعوة.`,
  childAccount: 'الدعوات مخصصة للوالدين فقط، ولا تُستخدم لحسابات الأبناء.',
  invalidTitle: 'هذا الرابط غير صالح',
  invalid: 'تحقق من نسخ الرابط كاملًا، أو اطلب دعوة جديدة.',
  expiredTitle: 'الدعوة انتهت',
  expired: (inviter: string) => `اطلب من ${inviter} إرسال دعوة جديدة.`,
  usedTitle: 'استُخدمت الدعوة',
  used: 'استُخدمت هذه الدعوة أو أُلغيت.',
};
