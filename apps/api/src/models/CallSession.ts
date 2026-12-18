import { Schema, model, type InferSchemaType } from 'mongoose';
import { CALL_TYPES, ROLES } from '@ruya/shared';

const callSessionSchema = new Schema(
  {
    visit: { type: Schema.Types.ObjectId, ref: 'Visit', required: true, index: true },
    child: { type: Schema.Types.ObjectId, ref: 'Child', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    participantName: { type: String, required: true },
    participantRole: { type: String, enum: Object.values(ROLES), required: true },
    type: { type: String, enum: CALL_TYPES, required: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date },
    /** "server" rows come from the video provider's webhook and are the trustworthy record; "client" rows are app-reported. */
    source: { type: String, enum: ['client', 'server'], default: 'client' },
    /** Provider's own id for a server-recorded join, so a retried webhook never creates a second row. */
    externalId: { type: String },
  },
  { timestamps: true },
);

callSessionSchema.index({ externalId: 1 }, { unique: true, sparse: true });

callSessionSchema.index({ child: 1, startedAt: -1 });

export type CallSession = InferSchemaType<typeof callSessionSchema>;
export const CallSessionModel = model('CallSession', callSessionSchema);
