import { Schema, model, type InferSchemaType } from 'mongoose';
import { LOCALES, DEFAULT_LOCALE, ROLES } from '@ruya/shared';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    /** Missing for accounts made with a link, Google or a phone code until a password is set. */
    passwordHash: { type: String, select: false },
    /** E.164, e.g. +201001234567. Set only once verified with a code. */
    phone: { type: String, unique: true, sparse: true },
    /** Keyed fingerprint only; the national ID itself is never stored. */
    nationalIdHash: { type: String, unique: true, sparse: true, select: false },
    /** Google's stable account id ("sub"), once the person signs in with Google. */
    googleId: { type: String, unique: true, sparse: true, select: false },
    /** Egyptian national ID, 14 digits. Missing on accounts made before it was required. */
    nationalId: { type: String, unique: true, sparse: true },
    /** Read from the national ID. */
    birthDate: { type: String },
    gender: { type: String, enum: ['male', 'female'] },
    governorateCode: { type: String },
    /** Main and extra contact numbers (E.164). Not verified; `phone` is the one proven by a code. */
    primaryPhone: { type: String },
    secondaryPhone: { type: String },
    /** Only when they live somewhere other than the governorate on their ID card. */
    residence: {
      type: new Schema({ governorate: { type: String, required: true }, address: { type: String, required: true } }, { _id: false }),
    },
    role: { type: String, required: true, enum: Object.values(ROLES) },
    locale: { type: String, enum: LOCALES, default: DEFAULT_LOCALE },
    /** Only for child accounts: the child profile this login belongs to. */
    child: { type: Schema.Types.ObjectId, ref: 'Child' },
    /** When the profile photo last changed; versions the photo URL so browsers fetch the new one. */
    photoAt: { type: Date },
    /** Bumped to sign the account out everywhere: a session token only works while its `tv` matches. */
    tokenVersion: { type: Number, default: 0, select: false },
    /** Soft-delete marker: the account is closed now and its data is purged after the grace period. */
    deletedAt: { type: Date, select: false },
  },
  { timestamps: true },
);

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
