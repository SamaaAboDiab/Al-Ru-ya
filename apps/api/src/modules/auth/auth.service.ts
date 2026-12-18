import bcrypt from 'bcryptjs';
import {
  ERROR_CODES,
  maskNationalId,
  parseNationalId,
  type LoginInput,
  type RegisterParentInput,
  type UserDTO,
} from '@ruya/shared';
import { ChildModel } from '../../models/Child';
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
    ...(user.primaryPhone ? { primaryPhone: user.primaryPhone } : {}),
    ...(user.secondaryPhone ? { secondaryPhone: user.secondaryPhone } : {}),
    ...(user.nationalId ? { nationalIdMasked: maskNationalId(user.nationalId) } : {}),
    ...(user.gender ? { gender: user.gender as UserDTO['gender'] } : {}),
    ...(user.birthDate ? { birthDate: user.birthDate } : {}),
    ...(user.governorateCode ? { governorateCode: user.governorateCode } : {}),
    ...(user.residence ? { residence: { governorate: user.residence.governorate, address: user.residence.address } } : {}),
    ...(user.nationalId || user.nationalIdHash ? { hasNationalId: true } : {}),
    ...(url ? { photoUrl: url } : {}),
  };
}

/** What a national ID tells us, as fields to store. Never typed in by the person. */
export function identityFromNationalId(value: string) {
  const parsed = parseNationalId(value);
  if (!parsed.ok) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'Invalid national ID', { nationalId: parsed.reason });
  }
  const { nationalId, birthDate, gender, governorateCode } = parsed.info;
  return { nationalId, birthDate, gender, governorateCode };
}

/** Friendly 409 before the unique index has to say it. */
export async function assertNationalIdFree(nationalId: string, exceptUserId?: string) {
  const taken = exceptUserId
    ? await UserModel.exists({ nationalId, _id: { $ne: exceptUserId } })
    : await UserModel.exists({ nationalId });
  if (taken || (await ChildModel.exists({ nationalId }))) {
    throw new AppError(409, ERROR_CODES.NATIONAL_ID_TAKEN, 'This national ID is already registered', {
      nationalId: 'NATIONAL_ID_TAKEN',
    });
  }
}

export async function assertEmailFree(email: string) {
  if (await UserModel.exists({ email })) {
    throw new AppError(409, ERROR_CODES.EMAIL_TAKEN, 'Email is already registered');
  }
}

/** US-01 */
export async function registerParent(input: RegisterParentInput, nationalIdSecret: string): Promise<UserDTO> {
  await assertEmailFree(input.email);
  await assertNationalIdFree(input.nationalId);
  try {
    const user = await UserModel.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      locale: input.locale,
      ...identityFromNationalId(input.nationalId),
      // The lookup hash is what sign-in by national ID and the admin search use.
      nationalIdHash: hashNationalId(input.nationalId, nationalIdSecret),
      primaryPhone: input.primaryPhone,
      ...(input.secondaryPhone ? { secondaryPhone: input.secondaryPhone } : {}),
      ...(input.residence ? { residence: input.residence } : {}),
      ...(input.phone ? { phone: input.phone } : {}),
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
  // Same rules and same stored fields as at sign-up: the identity read from the ID, plus the lookup hash.
  const identity = identityFromNationalId(nationalId);
  await assertNationalIdFree(identity.nationalId, userId);
  const current = await UserModel.findById(userId).select('role').lean();
  if (!current) throw AppError.unauthenticated();
  const expectedGender = current.role === 'mother' ? 'female' : current.role === 'father' ? 'male' : null;
  if (expectedGender && identity.gender !== expectedGender) {
    throw new AppError(400, ERROR_CODES.VALIDATION_FAILED, 'National ID does not match the account role', {
      nationalId: 'NATIONAL_ID_ROLE_MISMATCH',
    });
  }
  try {
    const user = await UserModel.findByIdAndUpdate(
      userId,
      { $set: { ...identity, nationalIdHash: hashNationalId(identity.nationalId, secret) } },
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
  // Everything read from the ID goes with it, so the account never keeps half an identity.
  await UserModel.updateOne(
    { _id: userId },
    { $unset: { nationalIdHash: 1, nationalId: 1, birthDate: 1, gender: 1, governorateCode: 1 } },
  );
}
