import type {
  CancelReason,
  CallType,
  ChildGender,
  DailyItem,
  DailyCategory,
  InviteStatus,
  Locale,
  NotificationType,
  ParentRole,
  Role,
  ScheduleDay,
  VisitAction,
  VisitHandoffAction,
  VisitMode,
  VisitStatus,
} from './constants';
import type { ErrorCode } from './errors';

export interface ParentSummary {
  id: string;
  name: string;
  role: ParentRole;
  /** Present when the person has a profile photo. Only family members can load it. */
  photoUrl?: string;
}

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: Role;
  locale: Locale;
  /** Present only when this session belongs to an email allowlisted for administration. */
  isAdmin?: boolean;
  /** Set only on /me: whether the account has a password (otherwise it signs in by link, Google or phone). */
  hasPassword?: boolean;
  /** Set only for child accounts: the child profile this login belongs to. */
  childId?: string;
  /** Verified mobile (E.164), when the person added one. */
  phone?: string;
  /** Main and extra contact numbers (E.164). */
  primaryPhone?: string;
  secondaryPhone?: string;
  /** National ID with the middle hidden, e.g. 2990•••••••••4. The full number is never sent back. */
  nationalIdMasked?: string;
  /** Read from the national ID. */
  gender?: ChildGender;
  birthDate?: string;
  /** Governorate code from the ID card (digits 8-9). */
  governorateCode?: string;
  /** Where they live, only when it differs from the ID card. */
  residence?: { governorate: string; address: string };
  /** Indicates the account has an optional national ID registered; the ID itself is never returned. */
  hasNationalId?: boolean;
  /** Present when the person has a profile photo. Only family members can load it. */
  photoUrl?: string;
}

export interface AdminParentDTO {
  id: string;
  name: string;
  email: string;
  role: ParentRole;
}

export interface AdminFamilySummaryDTO {
  id: string;
  parents: AdminParentDTO[];
  children: { id: string; name: string; hasAccount: boolean }[];
  registeredAccounts: number;
  totalMembers: number;
  pendingInvitations: number;
  visits: number;
  videoVisits: number;
  calls: number;
  latestVisitAt?: string;
}

export interface AdminDashboardDTO {
  metrics: {
    families: number;
    accounts: number;
    children: number;
    childAccounts: number;
    visits: number;
    videoVisits: number;
    calls: number;
  };
  families: AdminFamilySummaryDTO[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

/** What the browser needs to open a private video room. */
export interface CallRoomDTO {
  roomName: string;
  /** Host that serves the embed script and the call, e.g. 8x8.vc (JaaS) or meet.jit.si (development). */
  domain: string;
  /** URL of the embed script for this room. */
  scriptSrc: string;
  /** Short-lived signed token; present when the room needs one to be joined. */
  jwt?: string;
  /** True when the server records joins and leaves itself, so the browser must not. */
  serverLogged: boolean;
}

export type AdminFamilyFileDTO = Omit<AdminFamilySummaryDTO, 'children' | 'visits' | 'calls'> & {
  children: {
    id: string;
    name: string;
    birthDate: string;
    hasAccount: boolean;
    account?: { name: string; email: string; createdAt: string };
    invitations: { email: string; status: InviteStatus; createdAt: string; expiresAt: string }[];
  }[];
  visits: {
    id: string;
    childId: string;
    childName: string;
    parentName: string;
    date: string;
    startTime: string;
    endTime?: string;
    mode: VisitMode;
    status: VisitStatus;
    location?: string;
    cancelReason?: { code?: CancelReason; note?: string };
    history: VisitHistoryEntry[];
    handoffs: VisitHandoffDTO[];
    createdAt: string;
  }[];
  calls: {
    id: string;
    visitId: string;
    childId: string;
    childName: string;
    participantName: string;
    participantRole: Role;
    type: CallType;
    startedAt: string;
    endedAt?: string;
    durationSeconds?: number;
  }[];
};

export interface ChildDTO {
  id: string;
  name: string;
  birthDate: string;
  gender?: ChildGender;
  nationalIdMasked?: string;
  governorateCode?: string;
  hasAccount: boolean;
  parents: ParentSummary[];
  /** The photo the child set from their own account. */
  photoUrl?: string;
}

/** Result of any passwordless sign-in: either signed in, or a newcomer who must finish their account. */
export type SignInResultDTO = { status: 'signed-in'; user: UserDTO } | { status: 'signup' };

/** What a newcomer already proved, to prefill the last step. */
export interface SignupDraftDTO {
  name?: string;
  email?: string;
  phone?: string;
  /** True when the email came from the proof itself (a link or Google), so it can't be changed. */
  emailVerified: boolean;
}

/** Which sign-in methods this server has set up. */
export interface AuthMethodsDTO {
  google: boolean;
  phone: boolean;
}

/** What the inviting parent sees. `inviteUrl` is only returned right after creating it. */
export interface InvitationDTO {
  id: string;
  email: string;
  status: InviteStatus;
  expiresAt: string;
  inviteUrl?: string;
}

export interface ScheduleItemDTO {
  id: string;
  activity: string;
  day: ScheduleDay;
  startTime: string;
  endTime: string;
  location?: string;
  updatedAt: string;
}

/** US-07/08: one child's checklist for one date. */
export interface DailyLogDTO {
  date: string;
  today: string;
  /** The child's checklist template, including hidden items retained for older history. */
  items: DailyChecklistItemDTO[];
  /** Each checked item with the moment it was checked. */
  entries: { item: DailyItem; doneAt: string; label?: string }[];
  /** Child notes linked to checklist items, including items that are not checked. */
  notes: { item: DailyItem; note: string }[];
  updatedAt: string | null;
  /** True only for the child's own log, on the same day. */
  editable: boolean;
}

export interface DailyChecklistItemDTO {
  item: DailyItem;
  category: DailyCategory;
  active: boolean;
  custom: boolean;
  label?: string;
}

export interface VisitHistoryEntry {
  action: VisitAction;
  at: string;
  byName: string;
  byRole: Role;
}

export interface VisitHandoffDTO {
  action: VisitHandoffAction;
  at: string;
  byName: string;
  byRole: Role;
  note?: string;
  /** The other side confirming this handoff happened as recorded. */
  acknowledged?: { at: string; byName: string; byRole: Role };
  /** True when the asking user is not the recorder and nobody has acknowledged it yet. */
  canAcknowledge?: boolean;
}

/** US-09..13. `can*` flags are computed for the user who asked. */
export interface VisitDTO {
  id: string;
  childId: string;
  parent: ParentSummary;
  mode: VisitMode;
  date: string;
  startTime: string;
  endTime?: string;
  location?: string;
  status: VisitStatus;
  cancelReason?: { code?: CancelReason; note?: string };
  history: VisitHistoryEntry[];
  handoffs: VisitHandoffDTO[];
  canEdit: boolean;
  canConfirm: boolean;
  canCancel: boolean;
  canRecordPickup: boolean;
  canRecordDropoff: boolean;
}

export interface PushPublicKeyDTO {
  publicKey: string | null;
}

/** US-14/15 */
export interface MessageDTO {
  id: string;
  body: string;
  senderRole: Role;
  fromMe: boolean;
  createdAt: string;
  /** Whether the other side has opened it. */
  read: boolean;
}

export interface ConversationSummaryDTO {
  parent: ParentSummary;
  lastMessage?: { body: string; createdAt: string; fromMe: boolean };
  unread: number;
}

/** US-12 */
export interface NotificationDTO {
  id: string;
  type: NotificationType;
  childId: string;
  childName: string;
  visitId: string;
  actorName: string;
  actorRole: Role;
  visitDate: string;
  visitTime: string;
  reason?: { code?: CancelReason; note?: string };
  createdAt: string;
  read: boolean;
}

export interface NotificationListDTO {
  items: NotificationDTO[];
  unread: number;
}

/** What the invited person sees when opening the link. */
export interface InvitationPreviewDTO {
  childName: string;
  inviterName: string;
  email: string;
  status: InviteStatus;
  expiresAt: string;
}

export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = {
  success: false;
  error: { code: ErrorCode; message: string; fields?: Record<string, string> };
};
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface AdminMailSettingsDTO {
  /** Where emails are sent from right now: saved settings, the server environment, or nowhere (only logged). */
  source: 'database' | 'env' | 'none';
  enabled: boolean;
  host: string;
  port: number;
  user: string;
  from: string;
  hasPassword: boolean;
  updatedAt?: string;
}

export interface AdminMailStatusDTO {
  counts: { pending: number; dead: number; done: number };
  failures: { id: string; to: string; subject: string; status: 'pending' | 'dead'; attempts: number; lastError: string; at: string }[];
}
