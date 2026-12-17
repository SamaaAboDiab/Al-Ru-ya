import { Schema, model, type InferSchemaType } from 'mongoose';

const entrySchema = new Schema(
  {
    item: { type: String, required: true, maxlength: 80 },
    /** When the child checked it. Kept as-is if the same item is saved again. */
    doneAt: { type: Date, required: true },
    /** Snapshot of the label when first checked so renames do not rewrite old logs. */
    label: { type: String, trim: true, maxlength: 80 },
  },
  { _id: false },
);

const noteSchema = new Schema(
  {
    item: { type: String, required: true, maxlength: 80 },
    note: { type: String, required: true, maxlength: 300 },
  },
  { _id: false },
);

const dailyLogSchema = new Schema(
  {
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true },
    /** YYYY-MM-DD in the family's time zone. */
    date: { type: String, required: true },
    entries: { type: [entrySchema], default: [] },
    notes: { type: [noteSchema], default: [] },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

dailyLogSchema.index({ child: 1, date: 1 }, { unique: true });

export type DailyLog = InferSchemaType<typeof dailyLogSchema>;
export const DailyLogModel = model('DailyLog', dailyLogSchema);
