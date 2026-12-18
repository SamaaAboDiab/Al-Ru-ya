import { isValidObjectId } from 'mongoose';
import { ERROR_CODES, ROLES, type CallType, type Role } from '@ruya/shared';
import { CallSessionModel } from '../../models/CallSession';
import { UserModel } from '../../models/User';
import { VisitModel } from '../../models/Visit';
import type { AuthUser } from '../../middlewares/auth';
import { AppError } from '../../utils/AppError';
import { findAccessibleChild } from '../children/children.service';

export async function startCallSession(
  user: AuthUser,
  childId: string,
  visitId: string,
  type: CallType,
  now = new Date(),
) {
  const child = await findAccessibleChild(user, childId);
  if (!isValidObjectId(visitId)) throw AppError.notFound('Video call');
  const visit = await VisitModel.findOne({ _id: visitId, child: child._id })
    .select('parent mode cancelledAt')
    .lean();
  if (!visit || visit.mode !== 'video' || visit.cancelledAt) throw AppError.notFound('Video call');
  if (user.role !== ROLES.CHILD && String(visit.parent) !== user.id) throw AppError.forbidden();

  const participant = await UserModel.findById(user.id).select('name role').lean();
  if (!participant) throw AppError.unauthenticated();

  const session = await CallSessionModel.create({
    visit: visit._id,
    child: child._id,
    user: user.id,
    participantName: participant.name,
    participantRole: participant.role,
    type,
    startedAt: now,
  });
  return { id: String(session._id), startedAt: now.toISOString() };
}

export async function endCallSession(
  user: AuthUser,
  childId: string,
  visitId: string,
  sessionId: string,
  now = new Date(),
) {
  if (!isValidObjectId(childId) || !isValidObjectId(visitId) || !isValidObjectId(sessionId)) {
    throw AppError.notFound('Call session');
  }
  const filter = {
    _id: sessionId,
    child: childId,
    visit: visitId,
    user: user.id,
  };
  const ended = await CallSessionModel.findOneAndUpdate(
    { ...filter, $or: [{ endedAt: { $exists: false } }, { endedAt: null }] },
    { $set: { endedAt: now } },
    { returnDocument: 'after' },
  ).lean();
  if (ended?.endedAt) return { endedAt: ended.endedAt.toISOString() };
  if (ended) throw new AppError(409, ERROR_CODES.INTERNAL, 'Could not finish the call session');

  const existing = await CallSessionModel.findOne(filter).select('endedAt').lean();
  if (!existing) throw AppError.notFound('Call session');
  if (!existing.endedAt) {
    throw new AppError(409, ERROR_CODES.INTERNAL, 'Could not finish the call session');
  }
  return { endedAt: existing.endedAt.toISOString() };
}

export interface CallReportRow {
  visitId: string;
  participantName: string;
  participantRole: Role;
  type: CallType;
  startedAt: string;
  endedAt?: string;
  /** "server" rows come from the video provider's webhook; "client" rows were reported by the browser. */
  source: 'client' | 'server';
}

/** Every call join for a child, oldest first. Same access rule as the visit list. */
export async function listCallSessionsForChild(user: AuthUser, childId: string): Promise<CallReportRow[]> {
  const child = await findAccessibleChild(user, childId);
  const rows = await CallSessionModel.find({ child: child._id })
    .select('visit participantName participantRole type startedAt endedAt source')
    .sort({ startedAt: 1 })
    .limit(2000)
    .lean();
  return rows.map((r) => ({
    visitId: String(r.visit),
    participantName: r.participantName,
    participantRole: r.participantRole,
    type: r.type,
    startedAt: r.startedAt.toISOString(),
    endedAt: r.endedAt?.toISOString(),
    source: r.source === 'server' ? 'server' : 'client',
  }));
}
