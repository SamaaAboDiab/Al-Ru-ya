import { Router } from 'express';
import { deletePushSubscriptionSchema, pushSubscriptionSchema } from '@ruya/shared';
import type { Config } from '../../config';
import { requireAuth } from '../../middlewares/auth';
import { validateBody } from '../../middlewares/validate';
import * as controller from './notifications.controller';

/** Mounted under /api/notifications. Everyone only ever sees their own. */
export function notificationRoutes(config: Config) {
  const router = Router();

  router.use(requireAuth(config.JWT_SECRET));
  router.get('/push/public-key', (req, res) => controller.pushPublicKey(req, res, config));
  router.post('/push-subscriptions', validateBody(pushSubscriptionSchema), (req, res) =>
    controller.subscribePush(req, res, config),
  );
  router.delete('/push-subscriptions', validateBody(deletePushSubscriptionSchema), controller.unsubscribePush);
  router.get('/', controller.list);
  router.post('/read-all', controller.readAll);
  router.post('/:id/read', controller.read);

  return router;
}
