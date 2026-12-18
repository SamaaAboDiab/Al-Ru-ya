import type { Request, Response } from 'express';
import type { ParamsDictionary } from 'express-serve-static-core';
import type { DeletePushSubscriptionInput, PushSubscriptionInput } from '@ruya/shared';
import type { Config } from '../../config';
import { ok } from '../../utils/respond';
import * as notificationsService from './notifications.service';
import * as pushSubscriptionsService from './pushSubscriptions.service';

export async function list(req: Request, res: Response) {
  ok(res, await notificationsService.listNotifications(req.user!));
}

export async function read(req: Request<{ id: string }>, res: Response) {
  await notificationsService.markRead(req.user!, req.params.id);
  res.status(204).end();
}

export async function readAll(req: Request, res: Response) {
  await notificationsService.markAllRead(req.user!);
  res.status(204).end();
}

export async function pushPublicKey(_req: Request, res: Response, config: Config) {
  ok(res, pushSubscriptionsService.getPushPublicKey(config));
}

export async function subscribePush(
  req: Request<ParamsDictionary, unknown, PushSubscriptionInput>,
  res: Response,
  config: Config,
) {
  await pushSubscriptionsService.savePushSubscription(req.user!, req.body, config);
  ok(res, { subscribed: true }, 201);
}

export async function unsubscribePush(
  req: Request<ParamsDictionary, unknown, DeletePushSubscriptionInput>,
  res: Response,
) {
  await pushSubscriptionsService.removePushSubscription(req.user!, req.body.endpoint);
  res.status(204).end();
}
