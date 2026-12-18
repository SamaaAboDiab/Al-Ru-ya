import { Schema, model, type InferSchemaType } from 'mongoose';

/** Who opened which part of the admin area, and when. Append-only: the app never edits or deletes these. */
const adminAccessSchema = new Schema(
  {
    admin: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, enum: ['dashboard', 'family', 'search', 'mail'], required: true },
    /** The family file that was opened, for action "family". */
    target: { type: String },
    ip: { type: String },
    at: { type: Date, required: true, default: () => new Date() },
  },
  { versionKey: false },
);

adminAccessSchema.index({ at: -1 });
adminAccessSchema.index({ admin: 1, at: -1 });

export type AdminAccess = InferSchemaType<typeof adminAccessSchema>;
export const AdminAccessModel = model('AdminAccess', adminAccessSchema);
