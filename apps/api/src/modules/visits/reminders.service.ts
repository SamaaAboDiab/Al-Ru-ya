import { Types } from 'mongoose';
import { NOTIFICATION_TYPES, ROLES, addDays, nowIn, type Role } from '@ruya/shared';
import type { Config } from '../../config';
import { ChildModel } from '../../models/Child';
import { UserModel } from '../../models/User';
import { VisitModel } from '../../models/Visit';
import type { Logger } from '../../utils/logger';
import { notifyVisit } from '../notifications/notifications.service';

const WINDOW_MINUTES = 24 * 60;
/** The visit's parent is named in the reminder, but nobody "did" anything, so there is no real actor. */
const NO_ACTOR = new Types.ObjectId('000000000000000000000000').toHexString();

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Minutes from `now` until a visit starts, in the family's time zone (negative once it has begun). */
export function minutesUntil(visit: { date: string; startTime: string }, now: Date) {
  const local = nowIn(undefined, now);
  const dayOffset = visit.date === local.date ? 0 : visit.date === addDays(local.date, 1) ? 1 : visit.date < local.date ? -1 : 2;
  return dayOffset * 1440 + minutes(visit.startTime) - minutes(local.time);
}

/**
 * Sends one reminder for every open visit that starts within the next 24 hours. Safe to run often:
 * each visit is claimed with an atomic update first, so a second run (or a second server) skips it.
 */
export async function sendVisitReminders(delivery: { config: Config; logger: Logger }, now = new Date()) {
  const local = nowIn(undefined, now);
  const candidates = await VisitModel.find({
    date: { $in: [local.date, addDays(local.date, 1)] },
    cancelledAt: { $exists: false },
    reminderSentAt: { $exists: false },
    'handoffs.0': { $exists: false },
  }).lean();

  let sent = 0;
  for (const visit of candidates) {
    const until = minutesUntil(visit, now);
    if (until <= 0 || until > WINDOW_MINUTES) continue;

    const claimed = await VisitModel.updateOne(
      { _id: visit._id, reminderSentAt: { $exists: false }, cancelledAt: { $exists: false } },
      { $set: { reminderSentAt: now } },
    );
    if (claimed.modifiedCount === 0) continue;

    const [child, parent] = await Promise.all([
      ChildModel.findById(visit.child).select('name parents account').lean(),
      UserModel.findById(visit.parent).select('name role').lean(),
    ]);
    if (!child || !parent) continue;
    await notifyVisit(
      NOTIFICATION_TYPES.VISIT_REMINDER,
      child,
      visit,
      { id: NO_ACTOR, name: parent.name, role: (parent.role as Role) ?? ROLES.MOTHER },
      delivery,
    );
    sent++;
  }
  return { checked: candidates.length, sent };
}
