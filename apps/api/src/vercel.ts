import mongoose from 'mongoose';
import { createApp } from './app';
import { sendVisitPush } from './modules/notifications/webPush.service';
import { configureOutbox, createOutboxMailer, createOutboxSms } from './utils/outbox';
import { loadConfig } from './config';
import { createLogger } from './utils/logger';
import { createMailer } from './utils/mailer';
import { createSms } from './utils/sms';

const config = loadConfig({ ...process.env, NODE_ENV: 'production' });
const logger = createLogger(config.LOG_LEVEL, false);

// Small pool: every warm function instance holds its own connections, and Atlas caps the total.
await mongoose.connect(config.MONGODB_URI, { maxPoolSize: 5 });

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

export default createApp(config, logger, createOutboxMailer(), createOutboxSms(sms));
