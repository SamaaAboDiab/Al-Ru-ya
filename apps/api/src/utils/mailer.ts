import nodemailer from 'nodemailer';
import type { Config } from '../config';
import type { Logger } from './logger';
import { MailSettingsModel } from '../models/MailSettings';
import { openSecret } from './secretBox';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** Writes emails to the log instead of sending them. Used until SMTP is configured, and in tests. */
export function createLogMailer(logger: Logger): Mailer {
  return {
    async send(message) {
      logger.info({ mail: message }, 'Email (not sent: no mail provider configured)');
    },
  };
}

export interface SmtpSettings {
  host: string;
  port: number;
  user?: string | undefined;
  pass?: string | undefined;
  from: string;
}

/** Sends through any SMTP service. Port 465 uses TLS from the start; other ports upgrade with STARTTLS. */
export function createSmtpMailerFrom(settings: SmtpSettings): Mailer {
  const transport = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.port === 465,
    requireTLS: settings.port !== 465,
    auth: settings.user ? { user: settings.user, pass: settings.pass } : undefined,
  });
  return {
    async send(message) {
      await transport.sendMail({ from: settings.from, ...message });
    },
  };
}

export function createSmtpMailer(config: Config & { SMTP_HOST: string }): Mailer {
  return createSmtpMailerFrom({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    user: config.SMTP_USER,
    pass: config.SMTP_PASS,
    from: config.MAIL_FROM,
  });
}

/** SMTP settings the super admin saved in the database, if enabled and complete. */
export async function loadStoredSmtpSettings(secret: string): Promise<SmtpSettings | null> {
  const row = await MailSettingsModel.findOne({ key: 'mail' }).select('+passEncrypted').lean();
  if (!row?.enabled || !row.host) return null;
  const pass = row.passEncrypted ? openSecret(row.passEncrypted, secret) : null;
  if (row.passEncrypted && pass === null) throw new Error('Saved mail password cannot be decrypted (JWT_SECRET changed?)');
  return {
    host: row.host,
    port: row.port ?? 587,
    user: row.user || undefined,
    pass: pass ?? undefined,
    from: row.from || 'no-reply@localhost',
  };
}

const SETTINGS_CACHE_MS = 15_000;
let cached: { at: number; settings: SmtpSettings | null } | null = null;

/** Call after the settings change so the next email uses them at once. */
export function clearMailSettingsCache() {
  cached = null;
}

/**
 * Uses the settings saved by the super admin when there are any, otherwise the SMTP_* environment
 * variables, otherwise only logs. Read on each send (cached briefly), so changes need no redeploy.
 */
export function createMailer(config: Config, logger: Logger): Mailer {
  const fallback = config.SMTP_HOST ? createSmtpMailer({ ...config, SMTP_HOST: config.SMTP_HOST }) : createLogMailer(logger);
  if (!config.SMTP_HOST) logger.warn('SMTP_HOST is not set: emails use the settings saved in the admin area, or are only logged');
  return {
    async send(message) {
      if (!cached || Date.now() - cached.at > SETTINGS_CACHE_MS) {
        try {
          cached = { at: Date.now(), settings: await loadStoredSmtpSettings(config.JWT_SECRET) };
        } catch (err) {
          logger.error({ err }, 'Could not read saved mail settings; using the default mailer');
          cached = { at: Date.now(), settings: null };
        }
      }
      const mailer = cached.settings ? createSmtpMailerFrom(cached.settings) : fallback;
      await mailer.send(message);
    },
  };
}
