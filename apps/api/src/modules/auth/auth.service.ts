import bcrypt from 'bcryptjs';
import {
  ERROR_CODES,
  type LoginInput,
  type RegisterParentInput,
  type UserDTO,
} from '@ruya/shared';
import { UserModel, type User } from '../../models/User';
import { AppError } from '../../utils/AppError';
import { photoUrl } from '../photos/photos.service';
import { hashNationalId, isDuplicateNationalIdError } from './nationalId';

const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer', BCRYPT_ROUNDS);

export function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function toUserDTO(user: User & { _id: unknown }): UserDTO {
  const url = photoUrl(user._id, user.photoAt);
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role as UserDTO['role'],
    locale: (user.locale ?? 'ar') as UserDTO['locale'],
    ...(user.child ? { childId: String(user.child) } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.nationalIdHash ? { hasNationalId: true } : {}),
    ...(url ? { photoUrl: url } : {}),
  };
}

export async function assertEmailFree(email: string) {
  if (await UserModel.exists({ email })) {
    throw new AppError(409, ERROR_CODES.EMAIL_TAKEN, 'Email is already registered');
  }
}

/** US-01 */
export async function registerParent(input: RegisterParentInput, nationalIdSecret: string): Promise<UserDTO> {
  await assertEmailFree(input.email);
  try {
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      locale: input.locale,
      ...(input.phone ? { phone: input.phone } : {}),
      nationalIdHash: hashNationalId(input.nationalId, nationalIdSecret),
    });
    return toUserDTO(user.toObject());
  } catch (error) {
    if (isDuplicateNationalIdError(error)) {
      throw new AppError(409, ERROR_CODES.NATIONAL_ID_TAKEN, 'National ID already belongs to an account');
    }
    throw error;
  }
}

/** US-01 / US-03: parents and children sign in the same way; the role decides the page. */
export async function login(input: LoginInput, nationalIdSecret: string): Promise<UserDTO> {
  const user = input.nationalId
    ? await UserModel.findOne({ nationalIdHash: hashNationalId(input.nationalId, nationalIdSecret) })
        .select('+passwordHash')
        .lean()
    : input.email
      ? await UserModel.findOne({ email: input.email }).select('+passwordHash').lean()
      : null;
  const matches = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) {
    throw new AppError(401, ERROR_CODES.INVALID_CREDENTIALS, 'Wrong email or password');
  }
  return toUserDTO(user);
}

export async function getUser(userId: string): Promise<UserDTO> {
  const user = await UserModel.findById(userId).select('+nationalIdHash').lean();
  if (!user) throw AppError.unauthenticated();
  return toUserDTO(user);
}

export async function setNationalId(userId: string, nationalId: string, secret: string): Promise<UserDTO> {
  try {
    const user = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { nationalIdHash: hashNationalId(nationalId, secret) } },
      { returnDocument: 'after', runValidators: true },
    )
      .select('+nationalIdHash')
      .lean();
    if (!user) throw AppError.unauthenticated();
    return toUserDTO(user);
  } catch (error) {
    if (isDuplicateNationalIdError(error)) {
      throw new AppError(409, ERROR_CODES.NATIONAL_ID_TAKEN, 'National ID already belongs to an account');
    }
    throw error;
  }
}

export async function removeNationalId(userId: string): Promise<void> {
  await UserModel.updateOne({ _id: userId }, { $unset: { nationalIdHash: 1 } });
}
