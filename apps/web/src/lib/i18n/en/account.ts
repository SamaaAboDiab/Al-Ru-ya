import type { Dictionary } from '../types';

export const account: Dictionary['account'] = {
  title: 'My account',
  open: 'My account',
  settings: 'Settings',
  help: 'Help',
  footer: 'Stronger families, brighter futures',
  photoAdd: 'Choose a photo',
  photoChange: 'Edit photo',
  photoRemove: 'Delete photo',
  photoSaving: 'Saving photo…',
  settingsSubtitle: 'Your photo, number, app language, notifications and account details.',
  photoTitle: 'Profile photo',
  language: 'Language',
  languageHint: 'The language changes on this device.',
  arabic: 'العربية',
  english: 'English',
  details: 'Account details',
  name: 'Name',
  email: 'Email',
  role: 'Account type',
  helpSubtitle: 'Quick answers to the most common questions.',
  faq: [
    {
      q: "Who can see a child's information?",
      a: "The mother and father linked to the child, and the child. Each child's data is kept apart from their siblings', and no one else can reach it.",
    },
    {
      q: 'How is a visit confirmed?',
      a: 'The child logs the visit, and the parent the visit is with confirms the child is with them. The confirmation is saved with its time and author, and both parents see it.',
    },
    {
      q: "What if I can't make a visit?",
      a: "Open the visit and choose \"I can't visit\" with a reason. The other parent and the child are notified, and the visit stays in the log as cancelled.",
    },
    {
      q: 'Can the other parent read my messages with the child?',
      a: 'No. Each parent has a private conversation with the child that the other parent cannot see.',
    },
    {
      q: 'Can I change something logged yesterday?',
      a: 'No. Daily logs and visits can only be edited on the same day, so the record stays accurate.',
    },
  ],
};
