import { Schema, model, type InferSchemaType } from 'mongoose';

const pushSubscriptionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    endpoint: { type: String, required: true, unique: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
  },
  { timestamps: true },
);

pushSubscriptionSchema.index({ user: 1 });

export type PushSubscriptionRecord = InferSchemaType<typeof pushSubscriptionSchema>;
export const PushSubscriptionModel = model('PushSubscription', pushSubscriptionSchema);
