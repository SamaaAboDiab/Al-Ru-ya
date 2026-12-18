import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { OutboxModel } from '../src/models/Outbox';
import { createLogger } from '../src/utils/logger';
import { MAX_ATTEMPTS, backoffMs, drainOutbox, enqueue, type OutboxHandlers } from '../src/utils/outbox';
import { useTestApp } from './helpers';

const CRON = 'cron-secret-long-enough';
const ctx = useTestApp({ CRON_SECRET: CRON });
const logger = createLogger('silent', false);

function handlers(overrides: Partial<OutboxHandlers> = {}): OutboxHandlers {
  return { email: vi.fn(async () => {}), sms: vi.fn(async () => {}), push: vi.fn(async () => {}), ...overrides };
}

describe('outbox', () => {
  it('delivers a queued message once and keeps a short receipt', async () => {
    const h = handlers();
    await enqueue('email', { to: 'a@example.com', subject: 's', text: 't' });
    const first = await drainOutbox(h, logger);
    const second = await drainOutbox(h, logger);

    expect(first).toEqual({ sent: 1, retried: 0, dead: 0 });
    expect(second.sent).toBe(0);
    expect(h.email).toHaveBeenCalledOnce();
    const row = await OutboxModel.findOne().lean();
    expect(row!.status).toBe('done');
    expect(row!.expireAt!.getTime()).toBeGreaterThan(Date.now());
  });

  it('retries a failure later with a growing delay, then gives up and says so', async () => {
    const h = handlers({ sms: vi.fn(async () => { throw new Error('provider down'); }) });
    await enqueue('sms', { to: '+201001234567', body: 'code' });

    let now = new Date();
    const first = await drainOutbox(h, logger, { now });
    expect(first).toEqual({ sent: 0, retried: 1, dead: 0 });
    // Not due yet: nothing happens until the delay has passed.
    expect((await drainOutbox(h, logger, { now })).retried).toBe(0);

    for (let attempt = 2; attempt <= MAX_ATTEMPTS; attempt++) {
      now = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      await drainOutbox(h, logger, { now });
    }
    const row = await OutboxModel.findOne().lean();
    expect(row).toMatchObject({ status: 'dead', attempts: MAX_ATTEMPTS, lastError: 'provider down' });
    expect(h.sms).toHaveBeenCalledTimes(MAX_ATTEMPTS);
  });

  it('never lets two workers send the same message', async () => {
    const send = vi.fn(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });
    const h = handlers({ email: send });
    await enqueue('email', { to: 'a@example.com', subject: 's', text: 't' });
    await Promise.all([drainOutbox(h, logger), drainOutbox(h, logger), drainOutbox(h, logger)]);
    expect(send).toHaveBeenCalledOnce();
  });

  it('backs off 30s, 1m, 2m... capped at an hour', () => {
    expect(backoffMs(1, 0.5)).toBe(30_000);
    expect(backoffMs(3, 0.5)).toBe(120_000);
    expect(backoffMs(20, 0.5)).toBe(3_600_000);
  });
});

describe('internal routes', () => {
  it('need the cron secret', async () => {
    expect((await request(ctx.app).get('/api/internal/outbox/drain')).status).toBe(401);
    expect((await request(ctx.app).get('/api/internal/outbox/drain').set('Authorization', 'Bearer nope-nope-nope-nope')).status).toBe(401);
    const ok = await request(ctx.app).get('/api/internal/outbox/drain').set('Authorization', `Bearer ${CRON}`);
    expect(ok.status).toBe(200);
  });

  it('report whether the database answers', async () => {
    const res = await request(ctx.app).get('/api/internal/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ok', database: 'up' });
  });
});
