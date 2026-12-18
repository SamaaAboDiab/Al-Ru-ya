import { z } from 'zod';
import type { Config } from '../../config';
import { MailSettingsModel } from '../../models/MailSettings';
import { OutboxModel } from '../../models/Outbox';
import { clearMailSettingsCache, createSmtpMailerFrom, loadStoredSmtpSettings, type SmtpSettings } from '../../utils/mailer';
import { outboxRuntime } from '../../utils/outbox';
import { sealSecret } from '../../utils/secretBox';

export const mailSettingsInput = z.object({
  enabled: z.boolean(),
  host: z.string().trim().min(1).max(255),
  port: z.coerce.number().int().min(1).max(65535),
  user: z.string().trim().max(255).optional(),
  /** Missing keeps the saved password; an empty string removes it. */
  pass: z.string().max(500).optional(),
  from: z.string().trim().min(3).max(255),
});
export type MailSettingsInput = z.infer<typeof mailSettingsInput>;

export const mailTestInput = z.object({ to: z.email().max(255) });

export async function getMailSettings(config: Config) {
  const row = await MailSettingsModel.findOne({ key: 'mail' }).select('+passEncrypted').lean();
  const source = row?.enabled && row.host ? 'database' : config.SMTP_HOST ? 'env' : 'none';
  return {
    source,
    enabled: row?.enabled ?? false,
    host: row?.host ?? '',
    port: row?.port ?? 587,
    user: row?.user ?? '',
    from: row?.from ?? '',
    hasPassword: Boolean(row?.passEncrypted),
    updatedAt: row?.updatedAt?.toISOString(),
  };
}

export async function saveMailSettings(config: Config, input: MailSettingsInput, adminId: string) {
  const set: Record<string, unknown> = {
    enabled: input.enabled,
    host: input.host,
    port: input.port,
    user: input.user ?? '',
    from: input.from,
    updatedBy: adminId,
  };
  const update: Record<string, unknown> = { $set: set };
  if (input.pass !== undefined) {
    if (input.pass === '') update.$unset = { passEncrypted: 1 };
    else set.passEncrypted = sealSecret(input.pass, config.JWT_SECRET);
  }
  await MailSettingsModel.updateOne({ key: 'mail' }, update, { upsert: true });
  clearMailSettingsCache();
  return getMailSettings(config);
}

/** The settings emails would use right now: the saved ones, else the environment's. */
async function effectiveSettings(config: Config): Promise<SmtpSettings | null> {
  const stored = await loadStoredSmtpSettings(config.JWT_SECRET);
  if (stored) return stored;
  if (!config.SMTP_HOST) return null;
  return { host: config.SMTP_HOST, port: config.SMTP_PORT, user: config.SMTP_USER, pass: config.SMTP_PASS, from: config.MAIL_FROM };
}

/** Sends one real email straight away, so the admin sees the provider's own error if it fails. */
export async function sendTestMail(config: Config, to: string) {
  let settings: SmtpSettings | null;
  try {
    settings = await effectiveSettings(config);
  } catch (err) {
    return { sent: false as const, error: err instanceof Error ? err.message : 'Unknown error' };
  }
  if (!settings) return { sent: false as const, error: 'No mail provider is configured' };
  try {
    await createSmtpMailerFrom(settings).send({
      to,
      subject: 'Al-Ru\'ya: test email / رسالة تجريبية',
      text: 'If you can read this, outgoing email works.\n\nلو وصلتك الرسالة دي، الإيميل شغال.',
    });
    return { sent: true as const };
  } catch (err) {
    return { sent: false as const, error: (err instanceof Error ? err.message : 'Unknown error').slice(0, 300) };
  }
}

export async function getMailStatus() {
  const [pending, dead, done, recent] = await Promise.all([
    OutboxModel.countDocuments({ kind: 'email', status: 'pending' }),
    OutboxModel.countDocuments({ kind: 'email', status: 'dead' }),
    OutboxModel.countDocuments({ kind: 'email', status: 'done' }),
    OutboxModel.find({ kind: 'email', status: { $in: ['pending', 'dead'] }, lastError: { $exists: true } })
      .sort({ updatedAt: -1 })
      .limit(20)
      .lean(),
  ]);
  return {
    counts: { pending, dead, done },
    failures: recent.map((row) => {
      const payload = row.payload as { to?: string; subject?: string };
      return {
        id: String(row._id),
        to: payload.to ?? '',
        subject: payload.subject ?? '',
        status: row.status,
        attempts: row.attempts,
        lastError: row.lastError ?? '',
        at: row.updatedAt.toISOString(),
      };
    }),
  };
}

/** Gives every email the outbox gave up on a fresh set of attempts. */
export async function retryDeadMails() {
  const result = await OutboxModel.updateMany(
    { kind: 'email', status: 'dead' },
    { $set: { status: 'pending', attempts: 0, nextAttemptAt: new Date() }, $unset: { expireAt: 1, lockedUntil: 1 } },
  );
  outboxRuntime.kick();
  return { requeued: result.modifiedCount };
}
