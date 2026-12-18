import { z } from 'zod';
import {
  CANCEL_NOTE_MAX,
  CANCEL_REASONS,
  CALL_TYPES,
  DAILY_ITEMS,
  DAILY_LOG_ITEMS,
  LOCALES,
  LOCATION_MAX_LENGTH,
  MAX_DAILY_ITEMS,
  MESSAGE_MAX_LENGTH,
  PARENT_ROLES,
  PASSWORD_MIN_LENGTH,
  SCHEDULE_DAYS,
  VISIT_HANDOFF_ACTIONS,
} from './constants';
import { isIsoDate } from './dates';
import { checkFullName, normalizeFullName } from './fullName';
import { RESIDENCE_GOVERNORATE_CODES } from './governorates';
import { parseNationalId } from './nationalId';
import { normalizeEgyptMobile, toLatinDigits } from './phone';

const email = z.string().trim().toLowerCase().pipe(z.email('EMAIL_INVALID'));
const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'PASSWORD_TOO_SHORT')
  .max(128, 'PASSWORD_TOO_LONG');
/** Four parts, letters only, each at least three letters. */
const name = z
  .string()
  .superRefine((value, ctx) => {
    const failure = checkFullName(value);
    if (failure) ctx.addIssue({ code: 'custom', message: failure });
  })
  .transform(normalizeFullName);

/** An Egyptian national ID: 14 digits that read as a real birth date and governorate. Kept as plain digits. */
const nationalId = z.preprocess((value) => (value === undefined ? '' : value), z.string()).transform((value, ctx) => {
  const parsed = parseNationalId(value);
  if (!parsed.ok) {
    ctx.addIssue({ code: 'custom', message: parsed.reason });
    return z.NEVER;
  }
  return parsed.info.nationalId;
});

/** Where someone lives when that is not the governorate on their ID card. */
const residence = z.object({
  governorate: z.enum(RESIDENCE_GOVERNORATE_CODES, 'GOVERNORATE_REQUIRED'),
  address: z.string().trim().min(5, 'ADDRESS_REQUIRED').max(200, 'ADDRESS_TOO_LONG'),
});
export type ResidenceInput = z.infer<typeof residence>;

const ROLE_GENDER = { mother: 'female', father: 'male' } as const;

/** Checks that cross fields: the ID must match the role, and an ID issued abroad needs an address. */
function checkParentIdentity(
  value: { nationalId: string; role: keyof typeof ROLE_GENDER; residence?: unknown; primaryPhone?: string; secondaryPhone?: string },
  ctx: z.RefinementCtx,
) {
  const parsed = parseNationalId(value.nationalId);
  if (parsed.ok) {
    if (parsed.info.gender !== ROLE_GENDER[value.role]) {
      ctx.addIssue({ code: 'custom', path: ['nationalId'], message: 'NATIONAL_ID_ROLE_MISMATCH' });
    }
    if (parsed.info.bornAbroad && !value.residence) {
      ctx.addIssue({ code: 'custom', path: ['residence'], message: 'RESIDENCE_REQUIRED' });
    }
  }
  if (value.secondaryPhone && value.secondaryPhone === value.primaryPhone) {
    ctx.addIssue({ code: 'custom', path: ['secondaryPhone'], message: 'PHONE_SECONDARY_SAME' });
  }
}

/** An Egyptian mobile, normalized to E.164. */
const phone = z.string().transform((value, ctx) => {
  const e164 = normalizeEgyptMobile(value);
  if (!e164) {
    ctx.addIssue({ code: 'custom', message: 'PHONE_INVALID' });
    return z.NEVER;
  }
  return e164;
});
const phoneCode = z
  .string()
  .transform((value) => toLatinDigits(value).replace(/\s/g, ''))
  .pipe(z.string().regex(/^\d{6}$/, 'CODE_INVALID'));
/**
 * Signing in or searching only looks an ID up, so it needs 14 digits, not a valid check digit:
 * the strict checks belong to registration, and a typo here simply finds nobody.
 */
const lookupNationalId = z.preprocess(
  (value) => (typeof value === 'string' ? toLatinDigits(value.trim()) : value),
  z.string().regex(/^\d{14}$/, 'NATIONAL_ID_INVALID'),
);
const optionalLookupNationalId = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  lookupNationalId.optional(),
);

/** US-01 */
export const registerParentSchema = z.object({
  name,
  email,
  password,
  nationalId,
  /** The main contact number. Not verified by a code. */
  primaryPhone: phone,
  secondaryPhone: phone.optional(),
  residence: residence.optional(),
  /** A number proven with a code, which can also be used to sign in. */
  phone: phone.optional(),
  phoneCode: phoneCode.optional(),
  role: z.enum(PARENT_ROLES, 'ROLE_REQUIRED'),
  locale: z.enum(LOCALES).optional(),
}).refine((value) => Boolean(value.phone) === Boolean(value.phoneCode), {
  message: 'CODE_INVALID',
  path: ['phoneCode'],
}).superRefine(checkParentIdentity);
export type RegisterParentInput = z.infer<typeof registerParentSchema>;

/** US-01 / US-03 */
export const loginSchema = z.object({
  email: email.optional(),
  nationalId: optionalLookupNationalId,
  password: z.string().min(1, 'PASSWORD_REQUIRED').max(128),
}).refine((value) => Boolean(value.email) !== Boolean(value.nationalId), {
  message: 'LOGIN_IDENTIFIER_REQUIRED',
  path: ['identifier'],
});
export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Closing an account asks the person to prove it is them: their password, or, for accounts
 * that have none (link, Google or phone sign-in), their email typed out.
 */
export const deleteAccountSchema = z
  .object({
    password: z.string().max(128).optional(),
    confirmEmail: z.string().max(254).optional(),
  })
  .refine((value) => Boolean(value.password || value.confirmEmail), { message: 'CONFIRMATION_REQUIRED' });
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>;

export const nationalIdSchema = z.object({ nationalId });
export type NationalIdInput = z.infer<typeof nationalIdSchema>;

/** Admin search by a full national ID. */
export const nationalIdLookupSchema = z.object({ nationalId: lookupNationalId });

/** Forgot password: the reply is the same whether or not the email has an account. */
export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'RESET_LINK_INVALID').max(200, 'RESET_LINK_INVALID'),
  password,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** Sign in with an emailed link instead of a password. Newcomers get a link that starts an account. */
export const emailLinkSchema = z.object({
  email,
  locale: z.enum(LOCALES).optional(),
  /** Where to go after signing in, carried in the link. Same-site paths only. */
  next: z
    .string()
    .max(300)
    .regex(/^\/(?![/\\])/, 'NEXT_INVALID')
    .optional(),
});
export type EmailLinkInput = z.infer<typeof emailLinkSchema>;

export const linkTokenSchema = z.object({
  token: z.string().min(20, 'LINK_INVALID').max(200, 'LINK_INVALID'),
});
export type LinkTokenInput = z.infer<typeof linkTokenSchema>;

/**
 * The last step for someone who proved who they are with a link, Google or a phone code
 * but has no account yet. Email is asked only when that proof didn't include one.
 */
export const completeSignupSchema = z.object({
  name,
  role: z.enum(PARENT_ROLES, 'ROLE_REQUIRED'),
  email: email.optional(),
  nationalId,
  primaryPhone: phone,
  secondaryPhone: phone.optional(),
  residence: residence.optional(),
  locale: z.enum(LOCALES).optional(),
}).superRefine(checkParentIdentity);
export type CompleteSignupInput = z.infer<typeof completeSignupSchema>;

export const phoneSendSchema = z.object({ phone, locale: z.enum(LOCALES).optional() });
export type PhoneSendInput = z.infer<typeof phoneSendSchema>;

export const phoneVerifySchema = z.object({
  phone,
  code: phoneCode,
});
export type PhoneVerifyInput = z.infer<typeof phoneVerifySchema>;

/** Child profile, managed by the parents (any age). */
export const createChildSchema = z.object({
  name,
  /** Birth date, gender and governorate are read from it; they are never typed in. */
  nationalId,
});
export type CreateChildInput = z.infer<typeof createChildSchema>;

/** US-02 */
export const createChildAccountSchema = z.object({
  email,
  password,
});
export type CreateChildAccountInput = z.infer<typeof createChildAccountSchema>;

/** US-04 */
export const createInvitationSchema = z.object({ email });

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'TIME_INVALID');

/** US-06: one weekly activity. Times are "HH:MM", 24-hour. */
export const scheduleItemSchema = z
  .object({
    activity: z.string().trim().min(1, 'ACTIVITY_REQUIRED').max(60, 'ACTIVITY_TOO_LONG'),
    day: z.enum(SCHEDULE_DAYS, 'DAY_REQUIRED'),
    startTime: time,
    endTime: time,
    location: z
      .string()
      .trim()
      .max(LOCATION_MAX_LENGTH, 'LOCATION_TOO_LONG')
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((v) => v.endTime > v.startTime, { message: 'END_BEFORE_START', path: ['endTime'] });
export type ScheduleItemInput = z.infer<typeof scheduleItemSchema>;

/** US-07: the full set of items checked today. Unchecking means leaving it out. */
export const dailyLogSchema = z.object({
  items: z
    .array(z.union([
      z.enum(DAILY_LOG_ITEMS, 'ITEM_INVALID'),
      z.string().regex(/^custom:[a-f0-9-]{36}$/, 'ITEM_INVALID'),
    ]))
    .max(MAX_DAILY_ITEMS)
    .refine((items) => new Set(items).size === items.length, 'ITEM_DUPLICATE'),
  notes: z
    .array(z.object({
      item: z.union([
        z.enum(DAILY_LOG_ITEMS, 'ITEM_INVALID'),
        z.string().regex(/^custom:[a-f0-9-]{36}$/, 'ITEM_INVALID'),
      ]),
      note: z.string().trim().max(300, 'NOTE_TOO_LONG'),
    }))
    .max(MAX_DAILY_ITEMS)
    .refine((notes) => new Set(notes.map((entry) => entry.item)).size === notes.length, 'ITEM_DUPLICATE')
    .optional(),
});
export type DailyLogInput = z.infer<typeof dailyLogSchema>;

const dailyItemKey = z.union([
  z.enum(DAILY_ITEMS, 'ITEM_INVALID'),
  z.string().regex(/^custom:[a-f0-9-]{36}$/, 'ITEM_INVALID'),
]);

export const dailyItemChangeSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add'),
    category: z.enum(['worship', 'meals', 'health', 'education', 'skills', 'club']),
    label: z.string().trim().min(1, 'NAME_REQUIRED').max(80, 'NAME_TOO_LONG'),
  }),
  z.object({
    action: z.literal('edit'),
    item: dailyItemKey,
    label: z.string().trim().min(1, 'NAME_REQUIRED').max(80, 'NAME_TOO_LONG'),
  }),
  z.object({ action: z.literal('remove'), item: dailyItemKey }),
  z.object({ action: z.literal('restore'), item: dailyItemKey }),
]);
export type DailyItemChangeInput = z.infer<typeof dailyItemChangeSchema>;

const anyDate = z.string().refine(isIsoDate, 'DATE_INVALID');
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'PARENT_REQUIRED');

/** US-09: the child logs a visit with one of their parents. */
export const visitSchema = z
  .object({
    parentId: objectId,
    mode: z.enum(['in_person', 'video']).default('in_person'),
    date: anyDate,
    startTime: time,
    endTime: time.optional().or(z.literal('').transform(() => undefined)),
    location: z
      .string()
      .trim()
      .max(LOCATION_MAX_LENGTH, 'LOCATION_TOO_LONG')
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((v) => !v.endTime || v.endTime > v.startTime, { message: 'END_BEFORE_START', path: ['endTime'] });
export type VisitInput = z.infer<typeof visitSchema>;

export const callSessionSchema = z.object({ type: z.enum(CALL_TYPES) });
export type CallSessionInput = z.infer<typeof callSessionSchema>;

export const visitHandoffSchema = z.object({
  action: z.enum(VISIT_HANDOFF_ACTIONS),
  note: z
    .string()
    .trim()
    .max(CANCEL_NOTE_MAX, 'NOTE_TOO_LONG')
    .optional()
    .transform((v) => (v ? v : undefined)),
});
export type VisitHandoffInput = z.infer<typeof visitHandoffSchema>;

/** The other parent, or the child, confirms a recorded handoff. */
export const visitHandoffAckSchema = z.object({ action: z.enum(VISIT_HANDOFF_ACTIONS) });
export type VisitHandoffAckInput = z.infer<typeof visitHandoffAckSchema>;

const pushEndpoint = z
  .string()
  .url()
  .max(2048)
  .refine((value) => {
    const url = new URL(value);
    const knownPushHost =
      url.hostname === 'fcm.googleapis.com' ||
      url.hostname === 'updates.push.services.mozilla.com' ||
      url.hostname === 'push.services.mozilla.com' ||
      url.hostname === 'web.push.apple.com' ||
      url.hostname.endsWith('.notify.windows.com');
    return url.protocol === 'https:' && !url.username && !url.password && !url.port && knownPushHost;
  }, 'PUSH_ENDPOINT_INVALID');

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpoint,
  keys: z.object({
    p256dh: z.string().min(1).max(256),
    auth: z.string().min(1).max(128),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export const deletePushSubscriptionSchema = z.object({ endpoint: pushEndpoint });
export type DeletePushSubscriptionInput = z.infer<typeof deletePushSubscriptionSchema>;

/** US-11: a reason is required: one from the list, or a short note (required for "other"). */
const reasonFields = {
  reasonCode: z.enum(CANCEL_REASONS, 'REASON_REQUIRED').optional(),
  note: z
    .string()
    .trim()
    .max(CANCEL_NOTE_MAX, 'NOTE_TOO_LONG')
    .optional()
    .transform((v) => (v ? v : undefined)),
};
type ReasonFields = { reasonCode?: string; note?: string };
const hasReason = (v: ReasonFields) => Boolean(v.note) || (Boolean(v.reasonCode) && v.reasonCode !== 'other');

export const cancelVisitSchema = z
  .object(reasonFields)
  .refine(hasReason, { message: 'REASON_REQUIRED', path: ['reasonCode'] });
export type CancelVisitInput = z.infer<typeof cancelVisitSchema>;

/** US-11: "I can't visit" for a date the child hasn't logged. */
export const cantVisitSchema = z
  .object({ ...reasonFields, date: anyDate, startTime: time })
  .refine(hasReason, { message: 'REASON_REQUIRED', path: ['reasonCode'] });
export type CantVisitInput = z.infer<typeof cantVisitSchema>;

/** US-14/15 */
export const messageSchema = z.object({
  body: z.string().trim().min(1, 'MESSAGE_REQUIRED').max(MESSAGE_MAX_LENGTH, 'MESSAGE_TOO_LONG'),
});
export type MessageInput = z.infer<typeof messageSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
