import { timingSafeEqual } from 'node:crypto';
import { Router, type Request } from 'express';
import mongoose from 'mongoose';
import type { Config } from '../../config';
import { OutboxModel } from '../../models/Outbox';
import { AppError } from '../../utils/AppError';
import { drainOutbox, outboxRuntime } from '../../utils/outbox';
import { sendVisitReminders } from '../visits/reminders.service';

function authorized(req: Request, secret: string | undefined) {
  if (!secret) return false;
  const header = req.header('authorization') ?? '';
  const given = Buffer.from(header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '');
  const expected = Buffer.from(secret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Mounted under /api/internal: called by a scheduler, never by the web app. */
export function internalRoutes(config: Config) {
  const router = Router();

  // Vercel Cron sends GET with "Authorization: Bearer $CRON_SECRET".
  router.get('/outbox/drain', (req, res, next) => {
    if (!authorized(req, config.CRON_SECRET)) return next(AppError.unauthenticated());
    const { handlers, logger } = outboxRuntime;
    if (!handlers || !logger) return res.json({ success: true, data: { sent: 0, retried: 0, dead: 0 } });
    drainOutbox(handlers, logger, { limit: 100 })
      .then((result) => res.json({ success: true, data: result }))
      .catch(next);
  });

  // Day-before reminders. Safe to call as often as the scheduler likes (every visit is reminded once).
  router.get('/reminders/run', (req, res, next) => {
    if (!authorized(req, config.CRON_SECRET)) return next(AppError.unauthenticated());
    const logger = outboxRuntime.logger;
    if (!logger) return res.json({ success: true, data: { checked: 0, sent: 0 } });
    sendVisitReminders({ config, logger })
      .then((result) => res.json({ success: true, data: result }))
      .catch(next);
  });

  // Authenticated so the queue depth is not public.
  router.get('/outbox/stats', (req, res, next) => {
    if (!authorized(req, config.CRON_SECRET)) return next(AppError.unauthenticated());
    OutboxModel.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$status', count: { $sum: 1 } } }])
      .then((rows) => res.json({ success: true, data: Object.fromEntries(rows.map((row) => [row._id, row.count])) }))
      .catch(next);
  });

  // Deep health: is the database actually answering?
  router.get('/health', (_req, res) => {
    const connected = mongoose.connection.readyState === 1;
    if (!connected) return res.status(503).json({ success: false, error: { code: 'INTERNAL', message: 'Database unavailable' } });
    mongoose.connection
      .db!.admin()
      .ping()
      .then(() => res.json({ success: true, data: { status: 'ok', database: 'up' } }))
      .catch(() => res.status(503).json({ success: false, error: { code: 'INTERNAL', message: 'Database unavailable' } }));
  });

  return router;
}
