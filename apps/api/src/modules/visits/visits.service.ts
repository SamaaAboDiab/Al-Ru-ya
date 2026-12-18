import { randomBytes } from 'node:crypto';
import { isValidObjectId, type Types } from 'mongoose';
import {
  ERROR_CODES,
  NOTIFICATION_TYPES,
  ROLES,
  VISIT_STATUSES,
  nowIn,
  todayIn,
  type CancelReason,
  type CallRoomDTO,
  type CancelVisitInput,
  type CantVisitInput,
  type ParentSummary,
  type Role,
  type VisitAction,
  type VisitDTO,
  type VisitHandoffAction,
  type VisitHandoffInput,
  type VisitInput,
  type VisitStatus,
} from '@ruya/shared';
import type { Config } from '../../config';
import { UserModel } from '../../models/User';
import { VisitModel, type Visit } from '../../models/Visit';
import type { AuthUser } from '../../middlewares/auth';
import { AppError } from '../../utils/AppError';
import type { Logger } from '../../utils/logger';
import { toParentSummary } from '../photos/photos.service';
import { findAccessibleChild, withAccessibleChild } from '../children/children.service';
import { notifyVisit } from '../notifications/notifications.service';
import { jaasScriptSrc, signJaasToken } from './jaas.service';

const MAX_LISTED = 200;

type PopulatedParent = { _id: Types.ObjectId; name: string; role: string; photoAt?: Date | null };
type VisitDoc = Omit<Visit, 'parent'> & { _id: Types.ObjectId; parent: PopulatedParent; createdAt: Date };
type Actor = { id: string; name: string; role: Role };
type NotificationDelivery = { config: Config; logger: Logger };

export function visitStatus(v: Pick<Visit, 'date' | 'startTime' | 'confirmedAt' | 'cancelledAt'>, now: Date): VisitStatus {
  if (v.cancelledAt) return VISIT_STATUSES.CANCELLED;
  if (v.confirmedAt) return VISIT_STATUSES.CONFIRMED;
  const local = nowIn(undefined, now);
  const started = v.date < local.date || (v.date === local.date && v.startTime <= local.time);
  return started ? VISIT_STATUSES.PENDING : VISIT_STATUSES.UPCOMING;
}

function toDTO(v: VisitDoc, user: AuthUser, now: Date): VisitDTO {
  const status = visitStatus(v, now);
  const open = status === VISIT_STATUSES.UPCOMING || status === VISIT_STATUSES.PENDING;
  const isVisitParent = String(v.parent._id) === user.id;
  const code = v.cancelReason?.code ?? undefined;
  const note = v.cancelReason?.note ?? undefined;
  const handoffs = v.handoffs ?? [];
  const hasPickup = handoffs.some((handoff) => handoff.action === 'picked_up');
  const hasDropoff = handoffs.some((handoff) => handoff.action === 'dropped_off');
  const canRecordHandoff = user.role !== ROLES.CHILD && status !== VISIT_STATUSES.UPCOMING && status !== VISIT_STATUSES.CANCELLED;
  return {
    id: String(v._id),
    childId: String(v.child),
    parent: toParentSummary(v.parent),
    mode: v.mode ?? 'in_person',
    date: v.date,
    startTime: v.startTime,
    ...(v.endTime ? { endTime: v.endTime } : {}),
    ...(v.location ? { location: v.location } : {}),
    status,
    ...(code || note
      ? { cancelReason: { ...(code ? { code: code as CancelReason } : {}), ...(note ? { note } : {}) } }
      : {}),
    history: v.history.map((h) => ({
      action: h.action as VisitAction,
      at: h.at.toISOString(),
      byName: h.byName,
      byRole: h.byRole as Role,
    })),
    handoffs: handoffs.map((handoff) => {
      const ack = (v.handoffAcks ?? []).find((a) => a.action === handoff.action);
      return {
        action: handoff.action as VisitHandoffAction,
        at: handoff.at.toISOString(),
        byName: handoff.byName,
        byRole: handoff.byRole as Role,
        ...(handoff.note ? { note: handoff.note } : {}),
        ...(ack ? { acknowledged: { at: ack.at.toISOString(), byName: ack.byName, byRole: ack.byRole as Role } } : {}),
        canAcknowledge: !ack && String(handoff.by) !== user.id,
      };
    }),
    // US-09: the child edits their own entry on the day they logged it, while it is still open.
    canEdit:
      user.role === ROLES.CHILD &&
      String(v.createdBy) === user.id &&
      open &&
      handoffs.length === 0 &&
      todayIn(undefined, v.createdAt) === todayIn(undefined, now),
    // US-10: only the parent the child is with, once the visit has started.
    canConfirm: isVisitParent && status === VISIT_STATUSES.PENDING,
    canCancel: isVisitParent && open && handoffs.length === 0,
    canRecordPickup: canRecordHandoff && !hasPickup && !hasDropoff,
    canRecordDropoff: canRecordHandoff && hasPickup && !hasDropoff,
  };
}

async function loadActor(user: AuthUser): Promise<Actor> {
  const me = await UserModel.findById(user.id).select('name role').lean();
  if (!me) throw AppError.unauthenticated();
  return { id: user.id, name: me.name, role: me.role as Role };
}

function historyEntry(action: VisitAction, actor: Actor, at: Date) {
  return { action, at, by: actor.id, byName: actor.name, byRole: actor.role };
}

function assertLinkedParent(child: { parents: Types.ObjectId[] }, parentId: string) {
  if (!child.parents.some((p) => String(p) === parentId)) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'Pick one of your parents', { parentId: 'PARENT_REQUIRED' });
  }
}

async function loadVisit(childId: Types.ObjectId | string, visitId: string): Promise<VisitDoc> {
  if (!isValidObjectId(visitId)) throw AppError.notFound('Visit');
  const visit = await VisitModel.findOne({ _id: visitId, child: childId })
    .populate<{ parent: PopulatedParent }>('parent', 'name role photoAt')
    .lean();
  if (!visit) throw AppError.notFound('Visit');
  return visit as VisitDoc;
}

/** US-13: everything, newest first. Linked parents and the child can read it. */
export async function listVisits(
  user: AuthUser,
  childId: string,
  now = new Date(),
  { limit = MAX_LISTED, skip = 0 }: { limit?: number; skip?: number } = {},
) {
  const { result: visits } = await withAccessibleChild(user, childId, () =>
    VisitModel.find({ child: childId })
      .sort({ date: -1, startTime: -1, _id: -1 })
      .skip(skip)
      .limit(Math.min(Math.max(limit, 1), MAX_LISTED))
      .populate<{ parent: PopulatedParent }>('parent', 'name role photoAt')
      .lean(),
  );
  return (visits as VisitDoc[]).map((v) => toDTO(v, user, now));
}

export async function getVisit(user: AuthUser, childId: string, visitId: string, now = new Date()) {
  const { result: visit } = await withAccessibleChild(user, childId, () => loadVisit(childId, visitId));
  return toDTO(visit, user, now);
}

/**
 * Return a private room only to the child or the parent assigned to this video visit.
 * With JaaS configured the room is joined with a short-lived token signed here; without it
 * (development only) the public Jitsi server is used, and production refuses to place calls.
 */
export async function getCallRoom(user: AuthUser, childId: string, visitId: string, config: Config): Promise<CallRoomDTO> {
  const roomName = await ensureCallRoomName(user, childId, visitId);
  const { JAAS_APP_ID: appId, JAAS_KEY_ID: keyId, JAAS_PRIVATE_KEY: privateKey } = config;
  if (appId && keyId && privateKey) {
    const actor = await loadActor(user);
    return {
      roomName: `${appId}/${roomName}`,
      domain: '8x8.vc',
      scriptSrc: jaasScriptSrc(appId),
      jwt: signJaasToken({ appId, keyId, privateKey }, roomName, {
        id: user.id,
        name: actor.name,
        moderator: actor.role !== ROLES.CHILD,
      }),
      serverLogged: Boolean(config.JAAS_WEBHOOK_SECRET),
    };
  }
  if (config.NODE_ENV === 'production') {
    throw new AppError(503, ERROR_CODES.VIDEO_UNAVAILABLE, 'Video calls are not available right now');
  }
  return { roomName, domain: 'meet.jit.si', scriptSrc: 'https://meet.jit.si/external_api.js', serverLogged: false };
}

async function ensureCallRoomName(user: AuthUser, childId: string, visitId: string): Promise<string> {
  const { result: visit } = await withAccessibleChild(user, childId, () => loadVisit(childId, visitId));
  if (visit.mode !== 'video' || visit.cancelledAt) throw AppError.notFound('Video call');
  if (user.role !== ROLES.CHILD && String(visit.parent._id) !== user.id) throw AppError.forbidden();

  const filter = { _id: visit._id, child: childId, mode: 'video' as const };
  const existing = await VisitModel.findOne(filter).select('+callRoom').lean();
  if (existing?.callRoom) return existing.callRoom;

  const roomName = `ruya-${randomBytes(32).toString('hex')}`;
  const created = await VisitModel.findOneAndUpdate(
    { ...filter, $or: [{ callRoom: { $exists: false } }, { callRoom: null }] },
    { $set: { callRoom: roomName } },
    { returnDocument: 'after' },
  )
    .select('+callRoom')
    .lean();
  if (created?.callRoom) return created.callRoom;

  const raced = await VisitModel.findOne(filter).select('+callRoom').lean();
  if (raced?.callRoom) return raced.callRoom;
  throw AppError.notFound('Video call');
}

/** US-09: the child logs a visit; both parents see it and get notified. */
export async function logVisit(
  user: AuthUser,
  childId: string,
  input: VisitInput,
  now = new Date(),
  delivery?: NotificationDelivery,
) {
  const child = await findAccessibleChild(user, childId);
  assertLinkedParent(child, input.parentId);
  const actor = await loadActor(user);

  const created = await VisitModel.create({
    child: child._id,
    parent: input.parentId,
    mode: input.mode,
    ...(input.mode === 'video' ? { callRoom: `ruya-${randomBytes(32).toString('hex')}` } : {}),
    date: input.date,
    startTime: input.startTime,
    ...(input.endTime ? { endTime: input.endTime } : {}),
    ...(input.location ? { location: input.location } : {}),
    createdBy: user.id,
    history: [historyEntry('created', actor, now)],
  });
  await notifyVisit(NOTIFICATION_TYPES.VISIT_LOGGED, child, created, actor, delivery);
  return getVisit(user, childId, String(created._id), now);
}

/** US-09: same-day edits only, and not after confirmation, cancellation, or the first handoff. */
export async function editVisit(user: AuthUser, childId: string, visitId: string, input: VisitInput, now = new Date()) {
  const child = await findAccessibleChild(user, childId);
  const visit = await loadVisit(child._id, visitId);
  const current = toDTO(visit, user, now);
  if (!current.canEdit) {
    const closed = current.status === VISIT_STATUSES.CONFIRMED || current.status === VISIT_STATUSES.CANCELLED;
    if (closed) throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is already closed');
    if ((visit.handoffs ?? []).length) {
      throw new AppError(409, ERROR_CODES.VISIT_HANDOFF_STARTED, 'This visit has a recorded handoff');
    }
    throw new AppError(403, ERROR_CODES.VISIT_LOCKED, 'A visit can only be edited on the day it was logged');
  }
  assertLinkedParent(child, input.parentId);
  const actor = await loadActor(user);

  const fields = {
    parent: input.parentId,
    mode: input.mode,
    date: input.date,
    startTime: input.startTime,
    ...(input.endTime ? { endTime: input.endTime } : {}),
    ...(input.location ? { location: input.location } : {}),
    ...(input.mode === 'video' ? { callRoom: `ruya-${randomBytes(32).toString('hex')}` } : {}),
  };
  const unsetFields: Record<string, 1> = {};
  if (!input.endTime) unsetFields.endTime = 1;
  if (!input.location) unsetFields.location = 1;
  if (input.mode !== 'video') unsetFields.callRoom = 1;
  const updated = await VisitModel.updateOne(
    {
      _id: visit._id,
      confirmedAt: { $exists: false },
      cancelledAt: { $exists: false },
      'handoffs.0': { $exists: false },
    },
    {
      $set: fields,
      ...(Object.keys(unsetFields).length ? { $unset: unsetFields } : {}),
      $push: { history: historyEntry('edited', actor, now) },
    },
  );
  if (updated.modifiedCount === 0) await explainLostRace(child._id, visitId);
  return getVisit(user, childId, visitId, now);
}

/**
 * A guarded update matched nothing: somebody else changed the visit between our read and our write.
 * Say why from the visit as it is now. A recorded handoff is reported as such; any other change
 * (confirmed, cancelled) means the visit is closed.
 */
async function explainLostRace(childId: Types.ObjectId | string, visitId: string): Promise<never> {
  const current = await loadVisit(childId, visitId);
  if ((current.handoffs ?? []).length) {
    throw new AppError(409, ERROR_CODES.VISIT_HANDOFF_STARTED, 'This visit has a recorded handoff');
  }
  throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is already closed');
}

function assertVisitParent(visit: VisitDoc, user: AuthUser) {
  if (String(visit.parent._id) !== user.id) {
    throw new AppError(403, ERROR_CODES.NOT_VISIT_PARENT, 'Only the parent this visit is with can do this');
  }
}

/** US-10: the parent the child is with confirms it; recorded with time and author. */
export async function confirmVisit(
  user: AuthUser,
  childId: string,
  visitId: string,
  now = new Date(),
  delivery?: NotificationDelivery,
) {
  const child = await findAccessibleChild(user, childId);
  const visit = await loadVisit(child._id, visitId);
  assertVisitParent(visit, user);
  const status = visitStatus(visit, now);
  if (status === VISIT_STATUSES.UPCOMING) {
    throw new AppError(409, ERROR_CODES.VISIT_NOT_STARTED, 'The visit has not started yet');
  }
  if (status !== VISIT_STATUSES.PENDING) throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is already closed');

  const actor = await loadActor(user);
  const updated = await VisitModel.updateOne(
    { _id: visit._id, confirmedAt: { $exists: false }, cancelledAt: { $exists: false } },
    {
      $set: { confirmedAt: now, confirmedBy: user.id },
      $push: { history: historyEntry('confirmed', actor, now) },
    },
  );
  if (updated.modifiedCount === 0) throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is already closed');
  await notifyVisit(NOTIFICATION_TYPES.VISIT_CONFIRMED, child, visit, actor, delivery);
  return getVisit(user, childId, visitId, now);
}

/** A linked parent records each handoff once; drop-off is only available after pick-up. */
export async function recordVisitHandoff(
  user: AuthUser,
  childId: string,
  visitId: string,
  input: VisitHandoffInput,
  now = new Date(),
) {
  const child = await findAccessibleChild(user, childId);
  assertLinkedParent(child, user.id);
  const visit = await loadVisit(child._id, visitId);
  const status = visitStatus(visit, now);
  if (status === VISIT_STATUSES.UPCOMING) {
    throw new AppError(409, ERROR_CODES.HANDOFF_NOT_STARTED, 'The visit has not started yet');
  }
  if (status === VISIT_STATUSES.CANCELLED) {
    throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is cancelled');
  }

  const problem = handoffProblem(visit, input.action);
  if (problem) throw problem;

  const actor = await loadActor(user);
  const entry = {
    action: input.action,
    at: now,
    by: user.id,
    byName: actor.name,
    byRole: actor.role,
    ...(input.note ? { note: input.note } : {}),
  };
  const updated = await VisitModel.updateOne(
    {
      _id: visit._id,
      child: child._id,
      cancelledAt: { $exists: false },
      'handoffs.action': { $ne: input.action },
    },
    { $push: { handoffs: entry } },
  );
  if (updated.modifiedCount === 0) {
    const current = await loadVisit(child._id, visitId);
    if (current.cancelledAt) throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is cancelled');
    throw handoffProblem(current, input.action) ?? new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is already closed');
  }
  return getVisit(user, childId, visitId, now);
}

/**
 * The other side (the other parent, or the child) confirms a recorded handoff, so neither parent's word
 * stands alone. The recorder cannot confirm their own entry, and each handoff is confirmed once.
 */
export async function acknowledgeVisitHandoff(
  user: AuthUser,
  childId: string,
  visitId: string,
  action: VisitHandoffAction,
  now = new Date(),
) {
  const child = await findAccessibleChild(user, childId);
  const visit = await loadVisit(child._id, visitId);
  const handoff = (visit.handoffs ?? []).find((h) => h.action === action);
  if (!handoff) throw AppError.notFound('Handoff');
  if (String(handoff.by) === user.id) {
    throw new AppError(403, ERROR_CODES.FORBIDDEN, 'You cannot confirm your own record');
  }
  if ((visit.handoffAcks ?? []).some((a) => a.action === action)) {
    throw new AppError(409, ERROR_CODES.HANDOFF_ALREADY_RECORDED, 'This handoff is already confirmed');
  }
  const actor = await loadActor(user);
  const updated = await VisitModel.updateOne(
    { _id: visit._id, child: child._id, 'handoffAcks.action': { $ne: action } },
    { $push: { handoffAcks: { action, at: now, by: user.id, byName: actor.name, byRole: actor.role } } },
  );
  if (updated.modifiedCount === 0) {
    throw new AppError(409, ERROR_CODES.HANDOFF_ALREADY_RECORDED, 'This handoff is already confirmed');
  }
  return getVisit(user, childId, visitId, now);
}

/** Why this handoff cannot be recorded on this visit as it stands, or null when it can. */
function handoffProblem(visit: Pick<VisitDoc, 'handoffs'>, action: VisitHandoffAction): AppError | null {
  const handoffs = visit.handoffs ?? [];
  if (handoffs.some((handoff) => handoff.action === action)) {
    return new AppError(409, ERROR_CODES.HANDOFF_ALREADY_RECORDED, 'This handoff is already recorded');
  }
  if (action === 'dropped_off' && !handoffs.some((handoff) => handoff.action === 'picked_up')) {
    return new AppError(409, ERROR_CODES.HANDOFF_PICKUP_REQUIRED, 'Record pick-up before drop-off');
  }
  return null;
}

/** US-11: "I can't visit" on an open visit. The visit stays in the log as cancelled. */
export async function cancelVisit(
  user: AuthUser,
  childId: string,
  visitId: string,
  input: CancelVisitInput,
  now = new Date(),
  delivery?: NotificationDelivery,
) {
  const child = await findAccessibleChild(user, childId);
  const visit = await loadVisit(child._id, visitId);
  assertVisitParent(visit, user);
  const status = visitStatus(visit, now);
  if (status === VISIT_STATUSES.CONFIRMED || status === VISIT_STATUSES.CANCELLED) {
    throw new AppError(409, ERROR_CODES.VISIT_CLOSED, 'This visit is already closed');
  }
  if ((visit.handoffs ?? []).length) {
    throw new AppError(409, ERROR_CODES.VISIT_HANDOFF_STARTED, 'This visit has a recorded handoff');
  }

  const actor = await loadActor(user);
  const cancelReason = { ...(input.reasonCode ? { code: input.reasonCode } : {}), ...(input.note ? { note: input.note } : {}) };
  const updated = await VisitModel.updateOne(
    {
      _id: visit._id,
      confirmedAt: { $exists: false },
      cancelledAt: { $exists: false },
      'handoffs.0': { $exists: false },
    },
    {
      $set: { cancelledAt: now, cancelledBy: user.id, cancelReason },
      $push: { history: historyEntry('cancelled', actor, now) },
    },
  );
  if (updated.modifiedCount === 0) await explainLostRace(child._id, visitId);
  await notifyVisit(NOTIFICATION_TYPES.VISIT_CANCELLED, child, { ...visit, cancelReason }, actor, delivery);
  return getVisit(user, childId, visitId, now);
}

/** US-11: "I can't visit" for a date the child hasn't logged yet. Creates the record as cancelled. */
export async function reportCantVisit(
  user: AuthUser,
  childId: string,
  input: CantVisitInput,
  now = new Date(),
  delivery?: NotificationDelivery,
) {
  const child = await findAccessibleChild(user, childId);
  const actor = await loadActor(user);
  const cancelReason = { ...(input.reasonCode ? { code: input.reasonCode } : {}), ...(input.note ? { note: input.note } : {}) };

  const created = await VisitModel.create({
    child: child._id,
    parent: user.id,
    date: input.date,
    startTime: input.startTime,
    createdBy: user.id,
    cancelledAt: now,
    cancelledBy: user.id,
    cancelReason,
    history: [historyEntry('created', actor, now), historyEntry('cancelled', actor, now)],
  });
  await notifyVisit(NOTIFICATION_TYPES.VISIT_CANCELLED, child, created, actor, delivery);
  return getVisit(user, childId, String(created._id), now);
}
