import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { ChildModel } from '../src/models/Child';
import { MessageModel } from '../src/models/Message';
import { ProfilePhotoModel } from '../src/models/ProfilePhoto';
import { UserModel } from '../src/models/User';
import { VisitModel } from '../src/models/Visit';
import type { BlobStore } from '../src/utils/blobStore';
import { childPayload, linkedFamily, registerParent, useTestApp } from './helpers';

/** An in-memory stand-in for the private blob store. */
function fakeBlobs() {
  const files = new Map<string, Buffer>();
  const store: BlobStore = {
    async put(folder, bytes) {
      const url = `https://store.private.example/${folder}-${files.size + 1}-${Math.random().toString(36).slice(2)}`;
      files.set(url, bytes);
      return url;
    },
    async read(url) {
      return files.get(url) ?? null;
    },
    async remove(url) {
      files.delete(url);
    },
  };
  return { files, store };
}

const blobs = fakeBlobs();
const ctx = useTestApp({}, blobs.store);

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(32, 2)]);

describe('photos in the private blob store', () => {
  it('keep the bytes out of MongoDB, serve them only to family, and clean up after themselves', async () => {
    const f = await linkedFamily(ctx.app, 'blob');
    const set = await f.mother.put('/api/users/me/photo').set('Content-Type', 'image/png').send(PNG);
    expect(set.status).toBe(200);

    const row = await ProfilePhotoModel.findOne({ user: f.motherId }).lean();
    expect(row!.data).toBeFalsy();
    expect(row!.blobUrl).toBeTruthy();
    expect(blobs.files.size).toBe(1);

    const own = await f.father.get(`/api/users/${f.motherId}/photo`).buffer(true);
    expect(own.status).toBe(200);
    expect(Buffer.compare(own.body, PNG)).toBe(0);
    const stranger = await registerParent(ctx.app, { email: 'stranger@example.com' });
    expect((await stranger.agent.get(`/api/users/${f.motherId}/photo`)).status).toBe(404);

    // Replacing the photo deletes the previous file.
    await f.mother.put('/api/users/me/photo').set('Content-Type', 'image/jpeg').send(JPEG);
    expect(blobs.files.size).toBe(1);

    await f.mother.delete('/api/users/me/photo');
    expect(blobs.files.size).toBe(0);
  });
});

describe('closing an account', () => {
  it('asks for the password, then ends every session and erases the person but not the family record', async () => {
    const f = await linkedFamily(ctx.app, 'gone');
    const visit = await f.kid
      .post(`/api/children/${f.childId}/visits`)
      .send({ parentId: f.motherId, date: '2020-01-01', startTime: '10:00' });
    expect(visit.status).toBe(201);
    await f.kid.post(`/api/children/${f.childId}/conversations/${f.motherId}/messages`).send({ body: 'hello' });
    await f.mother.put('/api/users/me/photo').set('Content-Type', 'image/png').send(PNG);

    expect((await f.mother.delete('/api/account').send({ password: 'wrong-password' })).status).toBe(401);
    expect((await f.kid.delete('/api/account').send({ password: 'kidpass123' })).status).toBe(403);

    expect((await f.mother.delete('/api/account').send({ password: 'password123' })).status).toBe(204);

    // Signed out, and the old credentials no longer open anything.
    expect((await f.mother.get('/api/auth/me')).status).toBe(401);
    const again = await request(ctx.app).post('/api/auth/login').send({ email: 'monagone@example.com', password: 'password123' });
    expect(again.status).toBe(401);

    const closed = await UserModel.findById(f.motherId).select('+deletedAt').lean();
    expect(closed).toMatchObject({ name: 'Deleted account' });
    expect(closed!.email).toMatch(/@deleted\.invalid$/);
    expect(closed!.deletedAt).toBeInstanceOf(Date);
    expect(await ProfilePhotoModel.countDocuments({ user: f.motherId })).toBe(0);
    expect(await MessageModel.countDocuments({ parent: f.motherId })).toBe(0);

    // The father still has the child and the visit history, with the mother's name removed.
    const child = await ChildModel.findById(f.childId).lean();
    expect(child!.parents.map(String)).toEqual([f.fatherId]);
    const kept = await VisitModel.findOne({ child: f.childId }).lean();
    expect(kept!.history.every((entry) => entry.by.toString() !== f.motherId || entry.byName === 'Deleted account')).toBe(true);
    expect((await f.father.get(`/api/children/${f.childId}/visits`)).status).toBe(200);
  });

  it('erases the child too when the last parent leaves', async () => {
    const { agent } = await registerParent(ctx.app, { email: 'solo@example.com' });
    const child = await agent.post('/api/children').send(childPayload(11));
    expect(child.status).toBe(201);

    expect((await agent.delete('/api/account').send({ password: 'password123' })).status).toBe(204);
    expect(await ChildModel.countDocuments({ _id: child.body.data.id })).toBe(0);
  });

  it('lets an account without a password confirm with its email', async () => {
    const { agent } = await registerParent(ctx.app, { email: 'linkonly@example.com' });
    await UserModel.updateOne({ email: 'linkonly@example.com' }, { $unset: { passwordHash: 1 } });
    expect((await agent.delete('/api/account').send({ confirmEmail: 'someone@else.com' })).status).toBe(401);
    expect((await agent.delete('/api/account').send({ confirmEmail: 'LinkOnly@Example.com' })).status).toBe(204);
  });
});
