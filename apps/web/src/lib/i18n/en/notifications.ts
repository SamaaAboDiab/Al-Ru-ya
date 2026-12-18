import type { Dictionary } from '../types';

export const notifications: Dictionary['notifications'] = {
  title: 'Notifications',
  subtitle: 'Everything that happened with visits.',
  open: 'Notifications',
  unread: (n) => `${n} new`,
  markAll: 'Mark all as read',
  empty: 'No notifications yet.',
  visit_logged: 'New visit logged',
  visit_confirmed: 'Visit confirmed',
  visit_reminder: 'Visit coming up',
  visit_cancelled: "Can't visit",
  body: {
    visit_logged: (actor, when) => `Visit on ${when}, logged by ${actor}.`,
    visit_confirmed: (actor, when) => `Visit on ${when} confirmed by ${actor}.`,
    visit_cancelled: (actor, when) => `Visit on ${when} cancelled by ${actor}.`,
    visit_reminder: (actor, when) => `Your visit on ${when} with ${actor} is coming up.`,
  },
  when: (date, time) => `${date} at ${time}`,
};
