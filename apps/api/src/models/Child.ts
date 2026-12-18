import { Schema, model, type InferSchemaType } from 'mongoose';
import { DAILY_CATEGORIES } from '@ruya/shared';

const dailyItemPreferenceSchema = new Schema(
  {
    item: { type: String, required: true, maxlength: 80 },
    category: { type: String, enum: Object.keys(DAILY_CATEGORIES), required: true },
    label: { type: String, trim: true, maxlength: 80 },
    active: { type: Boolean, default: true },
    custom: { type: Boolean, default: false },
  },
  { _id: false },
);

const childSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    /** YYYY-MM-DD, kept as a string so the date never shifts with time zones. */
    birthDate: { type: String, required: true },
    gender: { type: String, enum: ['male', 'female'] },
    /** Egyptian national ID, 14 digits. Birth date, gender and governorate are read from it. */
    nationalId: { type: String, unique: true, sparse: true },
    governorateCode: { type: String },
    /** Parents linked to this child. Every child-scoped request is checked against this list. */
    parents: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [], index: true },
    /** The child's own login, created only from age 10 (US-02). */
    account: { type: Schema.Types.ObjectId, ref: 'User', unique: true, sparse: true },
    /** Per-child checklist overrides and custom items. Removed items stay archived for history. */
    dailyItemPreferences: { type: [dailyItemPreferenceSchema], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

export type Child = InferSchemaType<typeof childSchema>;
export const ChildModel = model('Child', childSchema);
