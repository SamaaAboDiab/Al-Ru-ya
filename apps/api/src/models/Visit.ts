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
  },
  { timestamps: true },
);

visitSchema.index({ child: 1, date: -1, startTime: -1 });
visitSchema.index({ callRoom: 1 }, { unique: true, sparse: true });

export type Visit = InferSchemaType<typeof visitSchema>;
export const VisitModel = model('Visit', visitSchema);
