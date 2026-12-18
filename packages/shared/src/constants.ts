export const ROLES = {
  MOTHER: 'mother',
  FATHER: 'father',
  CHILD: 'child',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const PARENT_ROLES = [ROLES.MOTHER, ROLES.FATHER] as const;
export type ParentRole = (typeof PARENT_ROLES)[number];

export const CHILD_GENDERS = ['male', 'female'] as const;
export type ChildGender = (typeof CHILD_GENDERS)[number];

/** US-02: a child can have their own login only from this age. */
export const MIN_CHILD_ACCOUNT_AGE = 10;

export const LOCALES = ['ar', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'ar';

export const PASSWORD_MIN_LENGTH = 8;
/** A password reset link works once, for this long. */
export const PASSWORD_RESET_TTL_MINUTES = 30;
/** A sign-in link works once, for this long. */
export const LOGIN_LINK_TTL_MINUTES = 15;
/** Phone sign-in codes: short, so they expire fast and allow only a few guesses. */
export const PHONE_CODE_LENGTH = 6;
export const PHONE_CODE_TTL_MINUTES = 10;
export const PHONE_CODE_MAX_ATTEMPTS = 5;
/** Each SMS costs money, so a number gets a code at most this often, and this many an hour. */
export const PHONE_CODE_RESEND_SECONDS = 60;
export const PHONE_CODES_PER_HOUR = 5;
/** After proving who they are, a newcomer has this long to finish creating the account. */
export const SIGNUP_DRAFT_TTL_MINUTES = 30;

/** US-04: an invitation to link the other parent stays valid for this many days. */
export const INVITE_TTL_DAYS = 7;
export const MAX_PARENTS_PER_CHILD = 2;

export const INVITE_STATUSES = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REVOKED: 'revoked',
  EXPIRED: 'expired',
} as const;
export type InviteStatus = (typeof INVITE_STATUSES)[keyof typeof INVITE_STATUSES];

/** US-06: days in week order. The week starts on Saturday, as in Egypt. */
export const SCHEDULE_DAYS = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'] as const;
export type ScheduleDay = (typeof SCHEDULE_DAYS)[number];
export const MAX_SCHEDULE_ITEMS = 100;

/**
 * US-07: what a child can check off for the day, grouped by area, in display order.
 * Keys are stored in logs, so existing keys must never be renamed or removed.
 */
export const DAILY_CATEGORIES = {
  worship: [
    'fajr', 'fajr_quran', 'fajr_adhkar',
    'dhuhr', 'dhuhr_quran', 'dhuhr_adhkar',
    'asr', 'asr_quran', 'asr_adhkar',
    'maghrib', 'maghrib_quran', 'maghrib_adhkar',
    'isha', 'isha_quran', 'isha_adhkar',
  ],
  meals: ['breakfast', 'lunch', 'dinner', 'snack'],
  health: ['medicine', 'doctor', 'therapy', 'water', 'sleep'],
  education: ['school', 'lesson', 'online_class', 'homework', 'study', 'exam_prep', 'reading'],
  skills: ['language', 'coding', 'art', 'music'],
  club: ['training', 'club', 'course'],
} as const;
export type DailyCategory = keyof typeof DAILY_CATEGORIES;
/** Older logs used one combined prayer, Quran, and adhkar checkbox. Keep those keys readable. */
export const LEGACY_WORSHIP_ITEMS = ['prayer', 'quran', 'adhkar'] as const;
export type DailyItem =
  | (typeof DAILY_CATEGORIES)[DailyCategory][number]
  | (typeof LEGACY_WORSHIP_ITEMS)[number]
  | `custom:${string}`;
export const DAILY_ITEMS = Object.values(DAILY_CATEGORIES).flat() as DailyItem[];
export const DAILY_LOG_ITEMS = [...DAILY_ITEMS, ...LEGACY_WORSHIP_ITEMS] as DailyItem[];
export const MAX_DAILY_ITEMS = 100;

/**
 * "Today" for daily logs and same-day edits. The MVP serves families in Egypt;
 * move this to the family's profile when other countries are added.
 */
export const FAMILY_TIMEZONE = 'Africa/Cairo';

/** US-13: a visit's status is derived from its data, never stored. */
export const VISIT_STATUSES = {
  UPCOMING: 'upcoming',
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
} as const;
export type VisitStatus = (typeof VISIT_STATUSES)[keyof typeof VISIT_STATUSES];
export const VISIT_MODES = ['in_person', 'video'] as const;
export type VisitMode = (typeof VISIT_MODES)[number];
export const CALL_TYPES = ['audio', 'video'] as const;
export type CallType = (typeof CALL_TYPES)[number];
/** The two parent-reported events that bracket an in-person visit. */
export const VISIT_HANDOFF_ACTIONS = ['picked_up', 'dropped_off'] as const;
export type VisitHandoffAction = (typeof VISIT_HANDOFF_ACTIONS)[number];
export const LOCATION_MAX_LENGTH = 80;

/** US-11: reasons a parent can pick for "I can't visit". "other" needs a note. */
export const CANCEL_REASONS = ['sick', 'work', 'travel', 'emergency', 'other'] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];
export const CANCEL_NOTE_MAX = 200;

/** US-13: visit edits/status changes are logged separately from the handoff events. */
export const VISIT_ACTIONS = ['created', 'edited', 'confirmed', 'cancelled'] as const;
export type VisitAction = (typeof VISIT_ACTIONS)[number];

/** US-12: in-app notifications about visits. */
export const NOTIFICATION_TYPES = {
  VISIT_LOGGED: 'visit_logged',
  VISIT_CONFIRMED: 'visit_confirmed',
  VISIT_CANCELLED: 'visit_cancelled',
  /** Sent once, within a day before a visit starts. */
  VISIT_REMINDER: 'visit_reminder',
} as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];

/** Profile photos are resized in the browser to a small square before upload, so this is generous. */
export const PROFILE_PHOTO_MAX_BYTES = 300 * 1024;
export const PROFILE_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ProfilePhotoType = (typeof PROFILE_PHOTO_TYPES)[number];

/** US-14: one conversation per child-parent pair. */
export const MESSAGE_MAX_LENGTH = 1000;
export const MESSAGES_PAGE_SIZE = 50;
