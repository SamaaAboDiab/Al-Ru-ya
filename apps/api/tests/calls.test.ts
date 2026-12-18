import { generateKeyPairSync } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { CallSessionModel } from '../src/models/CallSession';
import { linkedFamily, useTestApp } from './helpers';

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const APP_ID = 'vpaas-magic-cookie-test';
const SECRET = 'webhook-secret-long-enough';
const ctx = useTestApp({
  JAAS_APP_ID: APP_ID,
  JAAS_KEY_ID: 'key-1',
  // One-line form, as it would arrive from an environment variable.
  JAAS_PRIVATE_KEY: privateKey.replace(/\n/g, '\\n'),
  JAAS_WEBHOOK_SECRET: SECRET,
});

const today = () => new Date().toISOString().slice(0, 10);

async function videoVisit(f: Awaited<ReturnType<typeof linkedFamily>>) {
  const res = await f.kid
    .post(`/api/children/${f.childId}/visits`)
    .send({ parentId: f.fatherId, mode: 'video', date: today(), startTime: '10:00' });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

describe('private video rooms', () => {
  it('hand each person a short-lived token for their one room, signed by the server', async () => {
    const f = await linkedFamily(ctx.app, 'call');
    const visitId = await videoVisit(f);
    const url = `/api/children/${f.childId}/visits/${visitId}/call-room`;

    const asFather = await f.father.get(url);
    expect(asFather.status).toBe(200);
    expect(asFather.body.data).toMatchObject({ domain: '8x8.vc', serverLogged: true });
    expect(asFather.body.data.roomName.startsWith(`${APP_ID}/ruya-`)).toBe(true);

    const decoded = jwt.verify(asFather.body.data.jwt, publicKey, { algorithms: ['RS256'], audience: 'jitsi' }) as jwt.JwtPayload;
    expect(decoded.sub).toBe(APP_ID);
    expect(decoded.room).toBe(asFather.body.data.roomName.split('/')[1]);
    expect(decoded.context.user.moderator).toBe('true');
    expect(decoded.context.features.recording).toBe('false');
    expect(decoded.exp! - decoded.nbf!).toBeLessThanOrEqual(2 * 60 * 60 + 10);
    expect(jwt.decode(asFather.body.data.jwt, { complete: true })!.header.kid).toBe(`${APP_ID}/key-1`);

    const asKid = await f.kid.get(url);
    const kidToken = jwt.verify(asKid.body.data.jwt, publicKey, { algorithms: ['RS256'] }) as jwt.JwtPayload;
    expect(kidToken.context.user.moderator).toBe('false');
    expect(asKid.body.data.roomName).toBe(asFather.body.data.roomName);

    // The other parent is not part of this visit.
    expect((await f.mother.get(url)).status).toBe(403);
    expect((await request(ctx.app).get(url)).status).toBe(401);
  });
});

describe('call webhook', () => {
  async function setup() {
    const f = await linkedFamily(ctx.app, 'hook');
    const visitId = await videoVisit(f);
    const room = (await f.father.get(`/api/children/${f.childId}/visits/${visitId}/call-room`)).body.data.roomName as string;
    return { f, visitId, room };
  }
  const event = (room: string, userId: string, eventType: string, timestamp: number) => ({
    eventType,
    sessionId: 'sess-1',
    timestamp,
    fqn: room,
    data: { id: userId, participantJid: `p-${userId}` },
  });
  const post = (body: unknown, token = SECRET) => request(ctx.app).post(`/api/webhooks/jaas?token=${token}`).send(body as object);

  it('rejects calls without the shared secret', async () => {
    const { f, room } = await setup();
    expect((await post(event(room, f.fatherId, 'PARTICIPANT_JOINED', Date.now()), 'wrong-secret-value-xx')).status).toBe(401);
    expect((await request(ctx.app).post('/api/webhooks/jaas').send({})).status).toBe(401);
    expect(await CallSessionModel.countDocuments()).toBe(0);
  });

  it('records joins and leaves from the provider, once each', async () => {
    const { f, visitId, room } = await setup();
    const start = Date.now();
    expect((await post(event(room, f.fatherId, 'PARTICIPANT_JOINED', start))).body.data.result).toBe('joined');
    await post(event(room, f.fatherId, 'PARTICIPANT_JOINED', start)); // a retried delivery
    expect(await CallSessionModel.countDocuments()).toBe(1);

    await post(event(room, f.fatherId, 'PARTICIPANT_LEFT', start + 90_000));
    const row = await CallSessionModel.findOne().lean();
    expect(row).toMatchObject({ source: 'server', participantName: 'علي أحمد محمد حسن', participantRole: 'father' });
    expect(String(row!.visit)).toBe(visitId);
    expect(row!.endedAt!.getTime() - row!.startedAt.getTime()).toBe(90_000);
  });

  it('ignores events it cannot match to a visit and a person', async () => {
    const { f, room } = await setup();
    const unknownRoom = room.replace(/\/.*/, '/ruya-does-not-exist');
    expect((await post(event(unknownRoom, f.fatherId, 'PARTICIPANT_JOINED', Date.now()))).body.data.result).toBe('ignored');
    expect((await post(event(room, 'not-an-id', 'PARTICIPANT_JOINED', Date.now()))).body.data.result).toBe('ignored');
    expect((await post(event('other-app/ruya-x', f.fatherId, 'PARTICIPANT_JOINED', Date.now()))).body.data.result).toBe('ignored');
    expect(await CallSessionModel.countDocuments()).toBe(0);
  });
});
