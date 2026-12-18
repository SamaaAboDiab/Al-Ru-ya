import { isValidObjectId, Types } from 'mongoose';
import {
  INVITE_STATUSES,
  type AdminDashboardDTO,
  type AdminFamilyFileDTO,
  type AdminFamilySummaryDTO,
  type InviteStatus,
  type VisitStatus,
} from '@ruya/shared';
import { ChildModel } from '../../models/Child';
import { CallSessionModel } from '../../models/CallSession';
import { InvitationModel } from '../../models/Invitation';
import { UserModel } from '../../models/User';
import { VisitModel } from '../../models/Visit';
import { AppError } from '../../utils/AppError';
import { visitStatus } from '../visits/visits.service';

type AdminParent = { _id: Types.ObjectId; name: string; email: string; role: string };
type AdminAccount = { _id: Types.ObjectId; name: string; email: string; createdAt: Date };
type AdminChild = {
  _id: Types.ObjectId;
  name: string;
  birthDate: string;
  parents: AdminParent[];
  account?: AdminAccount | null;
};
type VisitTotals = {
  visits: number;
  videoVisits: number;
};
type VisitStats = VisitTotals & {
  _id: Types.ObjectId;
  latestVisitAt?: Date;
};
type CallStats = { _id: Types.ObjectId; calls: number };
type FamilyGroup = { id: string; parents: AdminParent[]; children: AdminChild[] };

async function loadChildren() {
  return ChildModel.find({})
    .select('name birthDate parents account')
    .populate<{ parents: AdminParent[] }>('parents', 'name email role')
    .populate<{ account: AdminAccount | null }>('account', 'name email createdAt')
    .sort({ createdAt: -1 })
    .lean();
}

function groupFamilies(children: AdminChild[]): FamilyGroup[] {
  const groups = new Map<string, FamilyGroup>();
  for (const child of children) {
    const parents = child.parents.filter(Boolean);
    const parentIds = parents.map((parent) => String(parent._id)).sort();
    const id = parentIds.length ? parentIds.join('_') : `child_${child._id}`;
    const group = groups.get(id) ?? { id, parents, children: [] };
    group.children.push(child);
    groups.set(id, group);
  }
  return [...groups.values()];
}

function toParent(parent: AdminParent) {
  return {
    id: String(parent._id),
    name: parent.name,
    email: parent.email,
    role: parent.role as AdminFamilySummaryDTO['parents'][number]['role'],
  };
}

function latestInviteStatus(status: string, expiresAt: Date, now: Date): InviteStatus {
  return status === INVITE_STATUSES.PENDING && expiresAt <= now ? INVITE_STATUSES.EXPIRED : status as InviteStatus;
}

async function loadVisitStats(childIds?: Types.ObjectId[]): Promise<{ byChild: Map<string, VisitStats>; totals: VisitTotals }> {
  const match = childIds ? [{ $match: { child: { $in: childIds } } }] : [];
  const rows = await VisitModel.aggregate<VisitTotals>([
    ...match,
    {
      $group: {
        _id: null,
        visits: { $sum: 1 },
        videoVisits: { $sum: { $cond: [{ $eq: ['$mode', 'video'] }, 1, 0] } },
      },
    },
  ]);
  const totals = rows[0] ?? { visits: 0, videoVisits: 0 };
  const byChildRows = await VisitModel.aggregate<VisitStats>([
    ...match,
    {
      $group: {
        _id: '$child',
        visits: { $sum: 1 },
        videoVisits: { $sum: { $cond: [{ $eq: ['$mode', 'video'] }, 1, 0] } },
        latestVisitAt: { $max: '$createdAt' },
      },
    },
  ]);
  return { byChild: new Map(byChildRows.map((row) => [String(row._id), row])), totals };
}

async function loadCallStats(childIds?: Types.ObjectId[]) {
  const match = childIds ? [{ $match: { child: { $in: childIds } } }] : [];
  const rows = await CallSessionModel.aggregate<CallStats>([
    ...match,
    { $group: { _id: '$child', calls: { $sum: 1 } } },
  ]);
  return {
    byChild: new Map(rows.map((row) => [String(row._id), row.calls])),
    total: rows.reduce((sum, row) => sum + row.calls, 0),
  };
}

function summarizeFamily(
  group: FamilyGroup,
  stats: Map<string, VisitStats>,
  callStats: Map<string, number>,
  pendingInvites: Map<string, number>,
): AdminFamilySummaryDTO {
  const children = group.children.map((child) => ({
    id: String(child._id),
    name: child.name,
    hasAccount: Boolean(child.account),
  }));
  const childStats = group.children.map((child) => stats.get(String(child._id)));
  const visitCount = childStats.reduce((sum, item) => sum + (item?.visits ?? 0), 0);
  const videoVisitCount = childStats.reduce((sum, item) => sum + (item?.videoVisits ?? 0), 0);
  const callCount = group.children.reduce(
    (sum, child) => sum + (callStats.get(String(child._id)) ?? 0),
    0,
  );
  const latestVisit = childStats.reduce<Date | undefined>((latest, item) => {
    if (!item?.latestVisitAt) return latest;
    return !latest || item.latestVisitAt > latest ? item.latestVisitAt : latest;
  }, undefined);

  return {
    id: group.id,
    parents: group.parents.map(toParent),
    children,
    registeredAccounts: group.parents.length + children.filter((child) => child.hasAccount).length,
    totalMembers: group.parents.length + children.length,
    pendingInvitations: group.children.reduce(
      (sum, child) => sum + (pendingInvites.get(String(child._id)) ?? 0),
      0,
    ),
    visits: visitCount,
    videoVisits: videoVisitCount,
    calls: callCount,
    ...(latestVisit ? { latestVisitAt: latestVisit.toISOString() } : {}),
  };
}

export async function getAdminDashboard(now = new Date(), page = 1, limit = 24): Promise<AdminDashboardDTO> {
  const [accounts, children, { byChild, totals }, { byChild: callStats, total: calls }, invitations] = await Promise.all([
    UserModel.countDocuments({}),
    loadChildren(),
    loadVisitStats(),
    loadCallStats(),
    InvitationModel.find({ status: INVITE_STATUSES.PENDING }).select('child expiresAt').lean(),
  ]);
  const pendingInvites = new Map<string, number>();
  for (const invitation of invitations) {
    if (invitation.expiresAt > now) {
      const childId = String(invitation.child);
      pendingInvites.set(childId, (pendingInvites.get(childId) ?? 0) + 1);
    }
  }
  const families = groupFamilies(children as AdminChild[])
    .map((group) => summarizeFamily(group, byChild, callStats, pendingInvites))
    .sort((a, b) => {
      const aActivity = a.latestVisitAt ?? '';
      const bActivity = b.latestVisitAt ?? '';
      return bActivity.localeCompare(aActivity) || a.parents[0]?.name.localeCompare(b.parents[0]?.name ?? '') || 0;
    });

  return {
    metrics: {
      families: families.length,
      accounts,
      children: children.length,
      childAccounts: children.filter((child) => child.account).length,
      visits: totals.visits,
      videoVisits: totals.videoVisits,
      calls,
    },
    families: families.slice((page - 1) * limit, page * limit),
    pagination: { page, limit, total: families.length, pages: Math.max(1, Math.ceil(families.length / limit)) },
  };
}

export async function searchFamilyIdsByNationalId(nationalIdHash: string): Promise<string[]> {
  const matchingParents = await UserModel.find({ nationalIdHash }).select('_id').lean();
  if (matchingParents.length === 0) return [];

  const children = await ChildModel.find({ parents: { $in: matchingParents.map((parent) => parent._id) } })
    .select('parents')
    .lean();
  return [...new Set(children.map((child) => child.parents.map(String).sort().join('_')))];
}

export async function getAdminFamilyFile(familyId: string, now = new Date()): Promise<AdminFamilyFileDTO> {
  const parentIds = familyId.split('_');
  const childOnlyId = parentIds.length === 2 && parentIds[0] === 'child' ? parentIds[1] : undefined;
  const validParentIds = childOnlyId ? [] : parentIds;
  if (
    (childOnlyId && !isValidObjectId(childOnlyId)) ||
    (!childOnlyId && (validParentIds.length < 1 || validParentIds.length > 2 || validParentIds.some((id) => !isValidObjectId(id))))
  ) {
    throw AppError.notFound('Family');
  }

  const childFilter = childOnlyId
    ? { _id: childOnlyId, parents: { $size: 0 } }
    : { parents: { $all: validParentIds.map((id) => new Types.ObjectId(id)), $size: validParentIds.length } };
  const children = await ChildModel.find(childFilter)
    .select('name birthDate parents account')
    .populate<{ parents: AdminParent[] }>('parents', 'name email role')
    .populate<{ account: AdminAccount | null }>('account', 'name email createdAt')
    .sort({ createdAt: -1 })
    .lean();
  if (children.length === 0) throw AppError.notFound('Family');

  const childIds = children.map((child) => child._id);
  const group = groupFamilies(children as AdminChild[])[0];
  const [invitations, visits, calls, { byChild }, { byChild: callStats }] = await Promise.all([
    InvitationModel.find({ child: { $in: childIds } }).select('child email status createdAt expiresAt').sort({ createdAt: -1 }).lean(),
    VisitModel.find({ child: { $in: childIds } })
      .select('child parent mode date startTime endTime location cancelledAt confirmedAt cancelReason history handoffs createdAt')
      .populate<{ parent: { name: string; email: string } | null }>('parent', 'name email')
      .sort({ createdAt: -1 })
      .lean(),
    CallSessionModel.find({ child: { $in: childIds } })
      .select('visit child participantName participantRole type startedAt endedAt')
      .sort({ startedAt: -1 })
      .lean(),
    loadVisitStats(childIds),
    loadCallStats(childIds),
  ]);
  const invitationsByChild = new Map<string, typeof invitations>();
  for (const invitation of invitations) {
    const key = String(invitation.child);
    const list = invitationsByChild.get(key) ?? [];
    list.push(invitation);
    invitationsByChild.set(key, list);
  }
  const pendingInvites = new Map<string, number>();
  for (const invitation of invitations) {
    if (latestInviteStatus(invitation.status, invitation.expiresAt, now) === INVITE_STATUSES.PENDING) {
      const childId = String(invitation.child);
      pendingInvites.set(childId, (pendingInvites.get(childId) ?? 0) + 1);
    }
  }
  const summary = summarizeFamily(group, byChild, callStats, pendingInvites);

  return {
    ...summary,
    children: children.map((child) => ({
      id: String(child._id),
      name: child.name,
      birthDate: child.birthDate,
      hasAccount: Boolean(child.account),
      ...(child.account
        ? {
            account: {
              name: child.account.name,
              email: child.account.email,
              createdAt: child.account.createdAt.toISOString(),
            },
          }
        : {}),
      invitations: (invitationsByChild.get(String(child._id)) ?? []).map((invitation) => ({
        email: invitation.email,
        status: latestInviteStatus(invitation.status, invitation.expiresAt, now),
        createdAt: invitation.createdAt.toISOString(),
        expiresAt: invitation.expiresAt.toISOString(),
      })),
    })),
    visits: visits.map((visit) => ({
      id: String(visit._id),
      childId: String(visit.child),
      childName: children.find((child) => String(child._id) === String(visit.child))?.name ?? '',
      parentName: visit.parent?.name ?? '',
      date: visit.date,
      startTime: visit.startTime,
      ...(visit.endTime ? { endTime: visit.endTime } : {}),
      mode: visit.mode,
      status: visitStatus(visit, now) as VisitStatus,
      ...(visit.location ? { location: visit.location } : {}),
      ...(visit.cancelReason?.code || visit.cancelReason?.note
        ? {
            cancelReason: {
              ...(visit.cancelReason.code ? { code: visit.cancelReason.code } : {}),
              ...(visit.cancelReason.note ? { note: visit.cancelReason.note } : {}),
            },
          }
        : {}),
      history: visit.history.map((entry) => ({
        action: entry.action,
        at: entry.at.toISOString(),
        byName: entry.byName,
        byRole: entry.byRole,
      })),
      handoffs: visit.handoffs.map((entry) => ({
        action: entry.action,
        at: entry.at.toISOString(),
        byName: entry.byName,
        byRole: entry.byRole,
        ...(entry.note ? { note: entry.note } : {}),
      })),
      createdAt: visit.createdAt.toISOString(),
    })),
    calls: calls.map((call) => ({
      id: String(call._id),
      visitId: String(call.visit),
      childId: String(call.child),
      childName: children.find((child) => String(child._id) === String(call.child))?.name ?? '',
      participantName: call.participantName,
      participantRole: call.participantRole as AdminFamilyFileDTO['calls'][number]['participantRole'],
      type: call.type as AdminFamilyFileDTO['calls'][number]['type'],
      startedAt: call.startedAt.toISOString(),
      ...(call.endedAt
        ? {
            endedAt: call.endedAt.toISOString(),
            durationSeconds: Math.max(0, Math.floor((call.endedAt.getTime() - call.startedAt.getTime()) / 1000)),
          }
        : {}),
    })),
  };
}
