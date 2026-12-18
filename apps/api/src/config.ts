import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  NATIONAL_ID_HMAC_SECRET: z.string().min(32).optional(),
  JWT_EXPIRES_IN_DAYS: z.coerce.number().int().positive().default(7),
  ADMIN_USER_IDS: z.string().default('').transform((value) =>
    value.split(',').map((id) => id.trim().toLowerCase()).filter(Boolean),
  ).pipe(z.array(z.string().regex(/^[a-f\d]{24}$/, 'ADMIN_USER_IDS must contain MongoDB user IDs'))),
  WEB_ORIGIN: z.url().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  // Email over SMTP (Gmail, Brevo, Resend, SendGrid...). Without SMTP_HOST, emails are only logged.
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  MAIL_FROM: z.string().min(1).default('الرؤية <no-reply@localhost>'),
  // "Sign in with Google" appears only when both are set (Google Cloud console, OAuth client).
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  // Phone codes by SMS through Twilio. TWILIO_FROM is a Twilio number, or a Messaging Service id (MG...).
  // Without these, codes are only logged, and phone sign-in is offered outside production only.
  TWILIO_ACCOUNT_SID: z.string().min(1).optional(),
  TWILIO_AUTH_TOKEN: z.string().min(1).optional(),
  TWILIO_FROM: z.string().min(1).optional(),
  VAPID_PUBLIC_KEY: z.string().min(1).optional(),
  VAPID_PRIVATE_KEY: z.string().min(1).optional(),
  VAPID_SUBJECT: z.string().min(1).optional(),
}).superRefine((env, ctx) => {
  const vapid = [env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY, env.VAPID_SUBJECT];
  if (vapid.some(Boolean) && !vapid.every(Boolean)) {
    ctx.addIssue({
      code: 'custom',
      path: ['VAPID_PUBLIC_KEY'],
      message: 'Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, and VAPID_SUBJECT together',
    });
  }
  if (env.VAPID_SUBJECT && !/^(mailto:.+|https:\/\/.+)$/i.test(env.VAPID_SUBJECT)) {
    ctx.addIssue({
      code: 'custom',
      path: ['VAPID_SUBJECT'],
      message: 'VAPID_SUBJECT must be a mailto: or https: URL',
    });
  }
});

export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}
