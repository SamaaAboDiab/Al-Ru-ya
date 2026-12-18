import bcrypt from 'bcryptjs';
import type { Types } from 'mongoose';
import { ERROR_CODES, PARENT_ROLES, type DeleteAccountInput } from '@ruya/shared';
import { CallSessionModel } from '../../models/CallSession';
import { ChildModel } from '../../models/Child';
import { DailyLogModel } from '../../models/DailyLog';
import { InvitationModel } from '../../models/Invitation';
import { LoginCodeModel } from '../../models/LoginCode';
import { MessageModel } from '../../models/Message';
import { NotificationModel } from '../../models/Notification';
import { PasswordResetModel } from '../../models/PasswordReset';
import { ProfilePhotoModel } from '../../models/ProfilePhoto';
import { PushSubscriptionModel } from '../../models/PushSubscription';
import { ScheduleItemModel } from '../../models/ScheduleItem';
import { UserModel } from '../../models/User';
import { VisitModel } from '../../models/Visit';
import type { AuthUser } from '../../middlewares/auth';
import { AppError } from '../../utils/AppError';
import type { BlobStore } from '../../utils/blobStore';
import type { Logger } from '../../utils/logger';

const DELETED_NAME = 'Deleted account';

async function deleteUserPhoto(userId: Types.ObjectId, blobs: BlobStore | null, logger: Logger) {
  const photo = await ProfilePhotoModel.findOne({ user: userId }).select('blobUrl').lean();
  await ProfilePhotoModel.deleteOne({ user: userId });
  if (photo?.blobUrl && blobs) {
    await blobs.remove(photo.blobUrl).catch((err: unknown) => logger.warn({ err }, 'Could not delete a photo file'));
  }
}

/** Removes a child profile and everything recorded about it, including the child's own login. */
async function purgeChild(child: { _id: Types.ObjectId; account?: Types.ObjectId | null }, blobs: BlobStore | null, logger: Logger) {
  await Promise.all([
    VisitModel.deleteMany({ child: child._id }),
    CallSessionModel.deleteMany({ child: child._id }),
    MessageModel.deleteMany({ child: child._id }),
    DailyLogModel.deleteMany({ child: child._id }),
    ScheduleItemModel.deleteMany({ child: child._id }),
    InvitationModel.deleteMany({ child: child._id }),
    NotificationModel.deleteMany({ child: child._id }),
  ]);
  if (child.account) {
    await deleteUserPhoto(child.account, blobs, logger);
    await Promise.all([
      PushSubscriptionModel.deleteMany({ user: child.account }),
      UserModel.deleteOne({ _id: child.account }),
    ]);
  }
  await ChildModel.deleteOne({ _id: child._id });
}

/**
 * Closes a parent's account. Sign-in stops at once and personal details are erased. What the
 * family needs is kept: visits stay in the other parent's record with the name shown as
 * "Deleted account". A child whose parents have all left is erased completely.
 */
export async function deleteAccount(
  user: AuthUser,
  input: DeleteAccountInput,
  blobs: BlobStore | null,
  logger: Logger,
) {
  if (!PARENT_ROLES.includes(user.role as (typeof PARENT_ROLES)[number])) throw AppError.forbidden();
  const account = await UserModel.findById(user.id).select('+passwordHash email phone').lean();
  if (!account) throw AppError.unauthenticated();

  const proven = account.passwordHash
    ? Boolean(input.password) && (await bcrypt.compare(input.password!, account.passwordHash))
    : (input.confirmEmail ?? '').trim().toLowerCase() === account.email;
  if (!proven) throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Confirmation does not match');

  const id = account._id;
  const contactPoints: string[] = [account.email];
  if (account.phone) contactPoints.push(account.phone);
  const children = await ChildModel.find({ parents: id }).select('parents account').lean();
  for (const child of children) {
    const others = child.parents.filter((parent) => String(parent) !== String(id));
    if (others.length === 0) await purgeChild(child, blobs, logger);
    else await ChildModel.updateOne({ _id: child._id }, { $pull: { parents: id } });
  }

  await deleteUserPhoto(id, blobs, logger);
  await Promise.all([
    MessageModel.deleteMany({ parent: id }),
    NotificationModel.deleteMany({ recipient: id }),
    PushSubscriptionModel.deleteMany({ user: id }),
    PasswordResetModel.deleteMany({ user: id }),
    LoginCodeModel.deleteMany({ target: { $in: contactPoints } }),
    InvitationModel.deleteMany({ invitedBy: id, status: 'pending' }),
    // The log keeps what happened, not who the person was.
    VisitModel.updateMany({ 'history.by': id }, { $set: { 'history.$[h].byName': DELETED_NAME } }, { arrayFilters: [{ 'h.by': id }] }),
    VisitModel.updateMany({ 'handoffs.by': id }, { $set: { 'handoffs.$[h].byName': DELETED_NAME } }, { arrayFilters: [{ 'h.by': id }] }),
    VisitModel.updateMany({ 'handoffAcks.by': id }, { $set: { 'handoffAcks.$[h].byName': DELETED_NAME } }, { arrayFilters: [{ 'h.by': id }] }),
    NotificationModel.updateMany({ actor: id }, { $set: { actorName: DELETED_NAME } }),
    CallSessionModel.updateMany({ user: id }, { $set: { participantName: DELETED_NAME } }),
  ]);

  await UserModel.updateOne(
    { _id: id },
    {
      $set: { name: DELETED_NAME, email: `deleted-${String(id)}@deleted.invalid`, deletedAt: new Date() },
      $unset: { phone: 1, googleId: 1, passwordHash: 1, photoAt: 1, child: 1 },
      $inc: { tokenVersion: 1 },
    },
  );
}
