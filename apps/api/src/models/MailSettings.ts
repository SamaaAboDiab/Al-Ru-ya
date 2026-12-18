import { Schema, model, type InferSchemaType } from 'mongoose';

/**
 * Outgoing email settings, edited by the super admin. One row only (key "mail").
 * When enabled they win over the SMTP_* environment variables.
 */
const mailSettingsSchema = new Schema(
  {
    key: { type: String, required: true, unique: true, default: 'mail' },
    enabled: { type: Boolean, default: false },
    host: { type: String, trim: true },
    port: { type: Number, default: 587 },
    user: { type: String, trim: true },
    /** Encrypted (see utils/secretBox); never returned to the browser. */
    passEncrypted: { type: String, select: false },
    from: { type: String, trim: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
);

export type MailSettings = InferSchemaType<typeof mailSettingsSchema>;
export const MailSettingsModel = model('MailSettings', mailSettingsSchema);
