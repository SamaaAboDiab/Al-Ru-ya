import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { toLatinDigits } from '@ruya/shared';
import type { Config } from './config';
import type { Logger } from './utils/logger';
import { createLogMailer, type Mailer } from './utils/mailer';
import { createLogSms, type SmsSender } from './utils/sms';
import { createVercelBlobStore, type BlobStore } from './utils/blobStore';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler';
import { authRoutes } from './modules/auth/auth.routes';
import { childrenRoutes } from './modules/children/children.routes';
import { childInvitationRoutes, invitationRoutes } from './modules/invitations/invitations.routes';
import { scheduleRoutes } from './modules/schedule/schedule.routes';
import { dailyLogRoutes } from './modules/dailyLogs/dailyLogs.routes';
import { visitRoutes } from './modules/visits/visits.routes';
import { notificationRoutes } from './modules/notifications/notifications.routes';
import { messageRoutes } from './modules/messages/messages.routes';
import { photoRoutes } from './modules/photos/photos.routes';
import { adminRoutes } from './modules/admin/admin.routes';
import { internalRoutes } from './modules/internal/internal.routes';
import { accountRoutes } from './modules/account/account.routes';
import { callWebhookRoutes } from './modules/visits/callWebhook';

/** Who a sign-in attempt is aimed at: the email, or the national ID (digits only, any numeral script). */
function credentialIdentifier(body: unknown): string {
  const { email, nationalId } = (body ?? {}) as { email?: unknown; nationalId?: unknown };
  if (typeof email === 'string' && email.trim()) return `email:${email.trim().toLowerCase()}`;
  if (typeof nationalId === 'string') return `nid:${toLatinDigits(nationalId).replace(/\D/g, '')}`;
  return '';
}

export function createApp(
  config: Config,
  logger: Logger,
  mailer: Mailer = createLogMailer(logger),
  sms: SmsSender = createLogSms(logger),
  blobs: BlobStore | null = createVercelBlobStore(config),
) {
  const app = express();

  app.disable('x-powered-by');
  // Behind the web app's /api rewrite and the platform edge, so the visitor's address comes from X-Forwarded-For.
  app.set('trust proxy', config.TRUST_PROXY_HOPS ?? (config.NODE_ENV === 'production' ? 2 : 0));
  app.use(helmet());
  app.use(cors({ origin: config.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (config.NODE_ENV !== 'test') app.use(pinoHttp({ logger }));

  const relaxed = config.NODE_ENV === 'test' && !config.RATE_LIMIT_IN_TEST;
  const limiter = (limit: number) =>
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: relaxed ? 1000 : limit,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => next({ status: 429 }),
    });
  // Password guessing is limited per address AND per email, so one attacker can't lock out an
  // account from everywhere and one noisy visitor can't use up everyone else's attempts.
  const credentialLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: relaxed ? 1000 : 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '')}|${credentialIdentifier(req.body)}`,
    handler: (_req, _res, next) => next({ status: 429 }),
  });
  const mailDeps = { mailer, logger, webOrigin: config.WEB_ORIGIN };

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok' } });
  });
  app.use('/api/auth', authRoutes(config, limiter(20), { ...mailDeps, sms }, credentialLimiter));
  app.use('/api/internal', internalRoutes(config));
  app.use('/api/webhooks', callWebhookRoutes(config, logger));
  app.use('/api/admin', adminRoutes(config));
  app.use(
    '/api/children/:childId/invitations',
    childInvitationRoutes(config, mailDeps, limiter(20)),
  );
  app.use('/api/children/:childId/schedule', scheduleRoutes(config));
  app.use('/api/children/:childId/daily-logs', dailyLogRoutes(config));
  app.use('/api/children/:childId/visits', visitRoutes(config, logger));
  app.use('/api/children/:childId/conversations', messageRoutes(config, limiter(300)));
  app.use('/api/notifications', notificationRoutes(config));
  app.use('/api/account', accountRoutes(config, logger, blobs, limiter(5)));
  app.use('/api/users', photoRoutes(config, limiter(30), blobs));
  app.use('/api/children', childrenRoutes(config));
  app.use('/api/invitations', invitationRoutes(config, mailDeps, limiter(60)));

  app.use(notFoundHandler);
  app.use(errorHandler(logger));
  return app;
}
