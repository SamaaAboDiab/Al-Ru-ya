import type { PushSubscriptionInput, PushPublicKeyDTO } from '@ruya/shared';
import type { Config } from '../../config';
import type { AuthUser } from '../../middlewares/auth';
import { PushSubscriptionModel } from '../../models/PushSubscription';
import { AppError } from '../../utils/AppError';

type ConfiguredPush = Config & Required<Pick<Config, 'VAPID_PUBLIC_KEY' | 'VAPID_PRIVATE_KEY' | 'VAPID_SUBJECT'>>;

function isPushConfigured(config: Config): config is ConfiguredPush {
  return Boolean(config.VAPID_PUBLIC_KEY && config.VAPID_PRIVATE_KEY && config.VAPID_SUBJECT);
}

export function getPushPublicKey(config: Config): PushPublicKeyDTO {
  return { publicKey: isPushConfigured(config) ? config.VAPID_PUBLIC_KEY : null };
}

export async function savePushSubscription(user: AuthUser, input: PushSubscriptionInput, config: Config) {
  if (!isPushConfigured(config)) {
    throw new AppError(503, 'PUSH_UNAVAILABLE', 'Push notifications are not configured');
  }

  await PushSubscriptionModel.updateOne(
    { endpoint: input.endpoint },
    {
      $set: { user: user.id, keys: input.keys },
      $setOnInsert: { endpoint: input.endpoint },
    },
    { upsert: true, runValidators: true },
  );
}

export async function removePushSubscription(user: AuthUser, endpoint: string) {
  await PushSubscriptionModel.deleteOne({ user: user.id, endpoint });
}
