import { Schema, model, type InferSchemaType } from 'mongoose';

export const OUTBOX_KINDS = ['email', 'sms', 'push'] as const;
export type OutboxKind = (typeof OUTBOX_KINDS)[number];

/**
 * A message the app has promised to deliver (email, SMS, push). It is written before the request
 * ends, so a crash or a provider outage loses nothing: the row is retried with a growing delay.
 */
const outboxSchema = new Schema(
  {
    kind: { type: String, enum: OUTBOX_KINDS, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['pending', 'done', 'dead'], default: 'pending' },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, required: true },
    /** While set and in the future, another worker has this row and must leave it alone. */
    lockedUntil: { type: Date },
    lastError: { type: String },
    /** When MongoDB may forget the row: a week after success, a month after giving up. */
    expireAt: { type: Date },
  },
  { timestamps: true },
);

outboxSchema.index({ status: 1, nextAttemptAt: 1 });
outboxSchema.index({ expireAt: 1 }, { expireAfterSeconds: 0 });

export type Outbox = InferSchemaType<typeof outboxSchema>;
export const OutboxModel = model('Outbox', outboxSchema);
