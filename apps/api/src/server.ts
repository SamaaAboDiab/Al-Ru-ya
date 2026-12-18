import mongoose from 'mongoose';
import { loadConfig } from './config';
import { createLogger } from './utils/logger';
import { createMailer } from './utils/mailer';
import { sendVisitReminders } from './modules/visits/reminders.service';
import { createSms } from './utils/sms';
import { createApp } from './app';
import { sendVisitPush } from './modules/notifications/webPush.service';
import { configureOutbox, createOutboxMailer, createOutboxSms, outboxRuntime } from './utils/outbox';

const config = loadConfig();
const logger = createLogger(config.LOG_LEVEL, config.NODE_ENV === 'development');

// Keep warm connections ready: opening a new TLS connection to a remote cluster costs
// several round trips, which otherwise lands on whichever request needed it.
await mongoose.connect(config.MONGODB_URI, { minPoolSize: 10, maxPoolSize: 50 });
logger.info('Connected to MongoDB');

const mailer = createMailer(config, logger);
const sms = createSms(config, logger);
configureOutbox(
  {
    email: (message) => mailer.send(message),
    sms: ({ to, body }) => sms.send(to, body),
    push: ({ recipients, type }) => sendVisitPush(recipients, { type: type as never }, config, logger),
  },
  logger,
);
// Unsent messages left by a crash or an outage are retried every minute while the server runs.
setInterval(() => outboxRuntime.kick(), 60_000).unref();
// Reminders for visits starting within a day; each visit is only ever reminded once.
setInterval(() => {
  void sendVisitReminders({ config, logger }).catch((err: unknown) => logger.error({ err }, 'Visit reminders failed'));
}, 10 * 60_000).unref();

const server = createApp(config, logger, createOutboxMailer(), createOutboxSms(sms)).listen(config.PORT, () => {
  logger.info(`API listening on http://localhost:${config.PORT}`);
});

async function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  server.close();
  await mongoose.disconnect();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
