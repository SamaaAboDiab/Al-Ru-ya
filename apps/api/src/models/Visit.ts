import { Schema, model, type InferSchemaType } from 'mongoose';
import {
  CANCEL_NOTE_MAX,
  CANCEL_REASONS,
  LOCATION_MAX_LENGTH,
  ROLES,
  VISIT_ACTIONS,
  VISIT_HANDOFF_ACTIONS,
} from '@ruya/shared';

const historySchema = new Schema(
  {
    action: { type: String, required: true, enum: VISIT_ACTIONS },
    at: { type: Date, required: true },
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Name and role as they were at the time, so the log reads correctly later. */
    byName: { type: String, required: true },
    byRole: { type: String, required: true, enum: Object.values(ROLES) },
  },
  { _id: false },
);

const handoffSchema = new Schema(
  {
    action: { type: String, required: true, enum: VISIT_HANDOFF_ACTIONS },
    at: { type: Date, required: true },
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    byName: { type: String, required: true },
    byRole: { type: String, required: true, enum: Object.values(ROLES) },
    note: { type: String, maxlength: CANCEL_NOTE_MAX },
  },
  { _id: false },
);

const ackSchema = new Schema(
  {
    action: { type: String, required: true, enum: VISIT_HANDOFF_ACTIONS },
    at: { type: Date, required: true },
    by: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    byName: { type: String, required: true },
    byRole: { type: String, required: true, enum: Object.values(ROLES) },
  },
  { _id: false },
);

/**
 * US-09..13. Visits are never deleted; changes and handoffs are append-only.
 * Status is derived: cancelled > confirmed > upcoming (before start) > pending.
 */
const visitSchema = new Schema(
  {
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true },
    /** The parent the child is with for this visit. */
    parent: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    mode: { type: String, enum: ['in_person', 'video'], default: 'in_person', required: true },
    /** Private, unguessable Jitsi room name; never included in VisitDTOs. */
    callRoom: { type: String, select: false },
    /** YYYY-MM-DD and HH:MM in the family's time zone. */
    date: { type: String, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String },
    location: { type: String, maxlength: LOCATION_MAX_LENGTH },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    confirmedAt: { type: Date },
    confirmedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancelledAt: { type: Date },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    cancelReason: {
      code: { type: String, enum: CANCEL_REASONS },
      note: { type: String },
    },
    history: { type: [historySchema], default: [] },
    handoffs: { type: [handoffSchema], default: [] },
    /** Confirmations of handoffs by the other side. Append-only like the rest. */
    handoffAcks: { type: [ackSchema], default: [] },
    /** Set once when the day-before reminder goes out, so it is never sent twice. */
    reminderSentAt: { type: Date },
  },
  { timestamps: true },
);

/**
 * The change log and handoff record are evidence, so they can only grow. Any update that would edit,
 * remove or reorder entries is refused here, whichever code path tries it. The one allowed rewrite is
 * the display name inside an entry when the person closes their account.
 */
const LOG_FIELDS = /^(history|handoffs|handoffAcks)(\.|$)/;
const NAME_ONLY = /^(history|handoffs|handoffAcks)\.\$\[\w*\]\.byName$/;

export function assertAppendOnly(update: unknown) {
  if (!update || typeof update !== 'object' || Array.isArray(update)) return;
  for (const [operator, fields] of Object.entries(update as Record<string, unknown>)) {
    if (!operator.startsWith('$')) {
      // A bare { history: [...] }, which Mongoose turns into $set.
      if (LOG_FIELDS.test(operator)) throw new Error(`Visit ${operator} is append-only`);
      continue;
    }
    if (!fields || typeof fields !== 'object') continue;
    for (const key of Object.keys(fields as object)) {
      if (!LOG_FIELDS.test(key)) continue;
      if (operator === '$push' && (key === 'history' || key === 'handoffs' || key === 'handoffAcks')) continue;
      if (operator === '$set' && NAME_ONLY.test(key)) continue;
      throw new Error(`Visit ${key} is append-only (${operator} refused)`);
    }
  }
}

for (const op of ['updateOne', 'updateMany', 'findOneAndUpdate'] as const) {
  visitSchema.pre(op, function () {
    assertAppendOnly(this.getUpdate());
  });
}
for (const op of ['replaceOne', 'findOneAndReplace'] as const) {
  visitSchema.pre(op, function () {
    throw new Error('Visits cannot be replaced');
  });
}

visitSchema.index({ child: 1, date: -1, startTime: -1 });
visitSchema.index({ callRoom: 1 }, { unique: true, sparse: true });

export type Visit = InferSchemaType<typeof visitSchema>;
export const VisitModel = model('Visit', visitSchema);
