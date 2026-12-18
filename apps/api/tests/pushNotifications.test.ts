import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config';
import { PushSubscriptionModel } from '../src/models/PushSubscription';
import { createLogger } from '../src/utils/logger';
import { sendVisitPush } from '../src/modules/notifications/webPush.service';
import { registerParent, useTestApp } from './helpers';

const webPushMocks = vi.hoisted(() => ({
  sendNotification: vi.fn(),
  setVapidDetails: vi.fn(),
}));

vi.mock('web-push', () => ({ default: webPushMocks }));

const ctx = useTestApp({
  VAPID_PUBLIC_KEY: 'test-public-key',
  VAPID_PRIVATE_KEY: 'test-private-key',
  VAPID_SUBJECT: 'mailto:push@example.com',
});

describe('push subscriptions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('exposes the public key and lets each user remove only their own subscription', async () => {
    const owner = await registerParent(ctx.app, { email: 'push-owner@example.com' });
    const other = await registerParent(ctx.app, { email: 'push-other@example.com' });
    const endpoint = 'https://fcm.googleapis.com/fcm/send/test-endpoint';
    const subscription = {
      endpoint,
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    };

    const keyResponse = await owner.agent.get('/api/notifications/push/public-key');
    expect(keyResponse.body.data.publicKey).toBe('test-public-key');

    const saved = await owner.agent.post('/api/notifications/push-subscriptions').send(subscription);
    expect(saved.status).toBe(201);
    expect(await PushSubscriptionModel.countDocuments({ user: owner.res.body.data.id })).toBe(1);

    const otherDelete = await other.agent.delete('/api/notifications/push-subscriptions').send({ endpoint });
    expect(otherDelete.status).toBe(204);
    expect(await PushSubscriptionModel.countDocuments({ endpoint })).toBe(1);

    const deleted = await owner.agent.delete('/api/notifications/push-subscriptions').send({ endpoint });
    expect(deleted.status).toBe(204);
    expect(await PushSubscriptionModel.countDocuments({ endpoint })).toBe(0);
  });

  it.each([
    'http://127.0.0.1/internal',
    'https://fcm.googleapis.com:8443/fcm/send/test-endpoint',
    'https://attacker.example/push',
  ])('rejects unsupported push endpoints: %s', async (endpoint) => {
    const { agent } = await registerParent(ctx.app, { email: 'push-invalid@example.com' });
    const response = await agent.post('/api/notifications/push-subscriptions').send({
      endpoint,
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.endpoint).toBe('PUSH_ENDPOINT_INVALID');
  });

  it('sends localized visit pushes and removes expired subscriptions', async () => {
    const owner = await registerParent(ctx.app, { email: 'push-delivery@example.com' });
    const userId = owner.res.body.data.id as string;
    const endpoint = 'https://fcm.googleapis.com/fcm/send/expired-endpoint';
    await PushSubscriptionModel.create({
      user: userId,
      endpoint,
      keys: { p256dh: 'public-key', auth: 'auth-key' },
    });

    webPushMocks.sendNotification.mockRejectedValueOnce(Object.assign(new Error('expired'), { statusCode: 410 }));
    await sendVisitPush(
      [userId],
      { type: 'visit_logged' },
      loadConfig({
        NODE_ENV: 'test',
        MONGODB_URI: 'mongodb://127.0.0.1:27017/ruya-test',
        JWT_SECRET: 'test-secret-that-is-long-enough-for-validation',
        VAPID_PUBLIC_KEY: 'test-public-key',
        VAPID_PRIVATE_KEY: 'test-private-key',
        VAPID_SUBJECT: 'mailto:push@example.com',
      }),
      createLogger('silent', false),
    );

    expect(webPushMocks.sendNotification).toHaveBeenCalledOnce();
    const payload = JSON.parse(String(webPushMocks.sendNotification.mock.calls[0]?.[1]));
    expect(payload).toMatchObject({ title: 'زيارة جديدة', url: '/notifications' });
    expect(payload.body).toBe('تم تسجيل زيارة جديدة. افتح الرؤية للتفاصيل.');
    expect(await PushSubscriptionModel.countDocuments({ endpoint })).toBe(0);
  });
});
