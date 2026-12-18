import type { Dictionary } from '../types';

export const home: Dictionary['home'] = {
  nextVisit: 'Next visit',
  familyVisits: "Children's upcoming visits",
  upcomingCount: (n) => `${n} ${n === 1 ? 'visit' : 'visits'}`,
  noFamilyVisits: 'No upcoming visits are scheduled for any child.',
  today: 'Today',
  tomorrow: 'Tomorrow',
  noUpcoming: 'No upcoming visits logged.',
  toConfirm: (n) => (n === 1 ? 'A visit is waiting for your confirmation' : `${n} visits are waiting for your confirmation`),
  withParent: (name) => `With ${name}`,
  dayProgress: (done, total) => `Today: ${done} of ${total}`,
  unreadMessages: (n) => (n === 1 ? '1 new message' : `${n} new messages`),
};
