import { describe, expect, it } from 'vitest';
import { addDays, nowIn, todayIn } from '@ruya/shared';
import { minutesUntil, sendVisitReminders } from '../src/modules/visits/reminders.service';
import { createLogger } from '../src/utils/logger';
import { linkedFamily, useTestApp } from './helpers';

const ctx = useTestApp();

describe('minutesUntil', () => {
  const now = new Date('2026-06-10T09:00:00Z');
  const local = nowIn(undefined, now);

  it('counts across midnight in the family time zone', () => {
    expect(minutesUntil({ date: local.date, startTime: local.time }, now)).toBe(0);
    expect(minutesUntil({ date: addDays(local.date, 1), startTime: '00:00' }, now)).toBeGreaterThan(0);
    expect(minutesUntil({ date: addDays(local.date, -1), startTime: '23:00' }, now)).toBeLessThan(0);
    expect(minutesUntil({ date: addDays(local.date, 3), startTime: '10:00' }, now)).toBeGreaterThan(24 * 60);
  });
});

describe('day-before reminders', () => {
  it('reminds everyone once, and only for visits starting within a day', async () => {
    const f = await linkedFamily(ctx.app, 'rem');
    // Tomorrow at midnight is always inside the next 24 hours; five days out never is.
    await f.kid.post(`/api/children/${f.childId}/visits`).send({ parentId: f.fatherId, date: addDays(todayIn(), 1), startTime: '00:00' });
    await f.kid.post(`/api/children/${f.childId}/visits`).send({ parentId: f.fatherId, date: addDays(todayIn(), 5), startTime: '10:00' });

    const delivery = { config: {} as never, logger: createLogger('silent', false) };
    expect((await sendVisitReminders(delivery)).sent).toBe(1);
    expect((await sendVisitReminders(delivery)).sent).toBe(0);

    const mother = (await f.mother.get('/api/notifications')).body.data.items as { type: string }[];
    expect(mother.filter((i) => i.type === 'visit_reminder')).toHaveLength(1);
    const kid = (await f.kid.get('/api/notifications')).body.data.items as { type: string }[];
    expect(kid.some((i) => i.type === 'visit_reminder')).toBe(true);
  });
});