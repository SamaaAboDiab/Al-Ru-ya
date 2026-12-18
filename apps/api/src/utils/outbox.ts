import { OutboxModel, type OutboxKind } from '../models/Outbox';
import type { MailMessage, Mailer } from './mailer';
import type { Logger } from './logger';
import type { SmsSender } from './sms';

export const MAX_ATTEMPTS = 6;
const LOCK_MS = 60_000;
const DONE_KEEP_MS = 7 * 24 * 60 * 60 * 1000;
const DEAD_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

export type OutboxPayloads = {
  email: MailMessage;
  sms: { to: string; body: string };
  push: { recipients: string[]; type: string };
};
export type OutboxHandlers = { [K in OutboxKind]: (payload: OutboxPayloads[K]) => Promise<void> };

/** 30s, 1m, 2m, 4m, 8m... capped at an hour, with a little jitter so retries do not arrive together. */
export function backoffMs(attempt: number, random = Math.random()) {
  return Math.min(30_000 * 2 ** (attempt - 1), 60 * 60 * 1000) * (0.9 + random * 0.2);
}

export async function enqueue<K extends OutboxKind>(kind: K, payload: OutboxPayloads[K], now = new Date()) {
  await OutboxModel.create({ kind, payload, nextAttemptAt: now });
}

/** Claims one due row at a time, so several workers can drain together without sending twice. */
async function claim(now: Date) {
  return OutboxModel.findOneAndUpdate(
    {
      status: 'pending',
      nextAttemptAt: { $lte: now },
      $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: { $lt: now } }],
    },
    { $set: { lockedUntil: new Date(now.getTime() + LOCK_MS) }, $inc: { attempts: 1 } },
    { sort: { nextAttemptAt: 1 }, returnDocument: 'after' },
  ).lean();
}

export interface DrainResult {
  sent: number;
  retried: number;
  dead: number;
}

export async function drainOutbox(
  handlers: OutboxHandlers,
  logger: Logger,
  { limit = 20, now = new Date() }: { limit?: number; now?: Date } = {},
): Promise<DrainResult> {
  const result: DrainResult = { sent: 0, retried: 0, dead: 0 };
  for (let i = 0; i < limit; i++) {
    const row = await claim(now);
    if (!row) break;
    try {
      const handler = handlers[row.kind as OutboxKind] as (payload: unknown) => Promise<void>;
      await handler(row.payload);
      await OutboxModel.updateOne(
        { _id: row._id },
        { $set: { status: 'done', expireAt: new Date(now.getTime() + DONE_KEEP_MS) }, $unset: { lockedUntil: 1 } },
      );
      result.sent++;
    } catch (err) {
      const message = err instanceof Error ? err.message.slice(0, 300) : 'unknown error';
      if (row.attempts >= MAX_ATTEMPTS) {
        logger.error({ err, kind: row.kind, id: String(row._id) }, 'Outbox message given up');
        await OutboxModel.updateOne(
          { _id: row._id },
          {
            $set: { status: 'dead', lastError: message, expireAt: new Date(now.getTime() + DEAD_KEEP_MS) },
            $unset: { lockedUntil: 1 },
          },
        );
        result.dead++;
      } else {
        logger.warn({ kind: row.kind, attempt: row.attempts }, 'Outbox message failed, will retry');
        await OutboxModel.updateOne(
          { _id: row._id },
          {
            $set: { lastError: message, nextAttemptAt: new Date(now.getTime() + backoffMs(row.attempts)) },
            $unset: { lockedUntil: 1 },
          },
        );
        result.retried++;
      }
    }
  }
  return result;
}

/**
 * The running app's outbox. It is configured once by the entry point (server or serverless).
 * When it is not configured (tests), callers send directly and nothing is queued.
 */
export const outboxRuntime: {
  handlers: OutboxHandlers | null;
  logger: Logger | null;
  /** Drains in the background; due rows left by earlier failures are picked up too. */
  kick(): void;
  /** Drains and waits, but never longer than `ms`. For work that should finish before the reply. */
  settle(ms: number): Promise<void>;
} = {
  handlers: null,
  logger: null,
  kick() {
    const { handlers, logger } = outboxRuntime;
    if (handlers && logger) void drainOutbox(handlers, logger).catch((err: unknown) => logger.error({ err }, 'Outbox drain failed'));
  },
  async settle(ms) {
    const { handlers, logger } = outboxRuntime;
    if (!handlers || !logger) return;
    await Promise.race([
      drainOutbox(handlers, logger).catch((err: unknown) => logger.error({ err }, 'Outbox drain failed')),
      new Promise((resolve) => setTimeout(resolve, ms)),
    ]);
  },
};

export function configureOutbox(handlers: OutboxHandlers, logger: Logger) {
  outboxRuntime.handlers = handlers;
  outboxRuntime.logger = logger;
}

/** A mailer that writes to the outbox; the real mailer runs from the drain, with retries. */
export function createOutboxMailer(): Mailer {
  return {
    async send(message) {
      await enqueue('email', message);
      outboxRuntime.kick();
    },
  };
}

export function createOutboxSms(real: SmsSender): SmsSender {
  return {
    live: real.live,
    async send(to, body) {
      await enqueue('sms', { to, body });
      outboxRuntime.kick();
    },
  };
}
