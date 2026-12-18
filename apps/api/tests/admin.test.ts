import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { UserModel } from '../src/models/User';
import { hashPassword } from '../src/modules/auth/auth.service';
import { linkedFamily, useTestApp } from './helpers';

const ADMIN_ID = '507f1f77bcf86cd799439011';
const ctx = useTestApp({ ADMIN_USER_IDS: ADMIN_ID });

async function createAdminAgent() {
  await UserModel.create({
    _id: ADMIN_ID,
    name: 'Admin',
    email: 'admin@example.com',
    passwordHash: await hashPassword('password123'),
    role: 'mother',
  });
  const agent = request.agent(ctx.app);
  const res = await agent.post('/api/auth/admin-login').send({ email: 'admin@example.com', password: 'password123' });
  expect(res.status).toBe(200);
  return agent;
}

describe('admin dashboard', () => {
  it('only serves family data to a signed-in, allowlisted admin', async () => {
    const family = await linkedFamily(ctx.app, 'admin');
    const anonymous = await request(ctx.app).get('/api/admin/dashboard');
    const regular = await family.mother.get('/api/admin/dashboard');
    const regularAdminLogin = await family.mother.post('/api/auth/admin-login').send({
      email: `monaadmin@example.com`,
      password: 'password123',
    });

    expect(anonymous.status).toBe(401);
    expect(regular.status).toBe(403);
    expect(regularAdminLogin.status).toBe(403);
    expect(regularAdminLogin.body.error.code).toBe('ADMIN_REQUIRED');

    const agent = await createAdminAgent();
    expect((await agent.get('/api/auth/me')).body.data.isAdmin).toBe(true);

    const visit = await family.kid.post(`/api/children/${family.childId}/visits`).send({
      parentId: family.motherId,
      date: '2099-01-01',
      startTime: '15:30',
      endTime: '16:00',
      mode: 'video',
    });
    expect(visit.status).toBe(201);
    const wrongParticipant = await family.father
      .post(`/api/children/${family.childId}/visits/${visit.body.data.id}/call-sessions`)
      .send({ type: 'video' });
    expect(wrongParticipant.status).toBe(403);
    const callSession = await family.kid
      .post(`/api/children/${family.childId}/visits/${visit.body.data.id}/call-sessions`)
      .send({ type: 'audio' });
    expect(callSession.status).toBe(201);
    const callEnd = await family.kid.post(
      `/api/children/${family.childId}/visits/${visit.body.data.id}/call-sessions/${callSession.body.data.id}/end`,
    );
    expect(callEnd.status).toBe(200);

    const dashboard = await agent.get('/api/admin/dashboard');
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data.metrics).toMatchObject({
      families: 1,
      accounts: 4,
      children: 1,
      childAccounts: 1,
      visits: 1,
      videoVisits: 1,
      calls: 1,
    });
    const familySummary = dashboard.body.data.families[0];
    expect(familySummary.parents).toHaveLength(2);
    expect(familySummary.parents.every((parent: { email: string }) => parent.email.endsWith('@example.com'))).toBe(true);
    expect(familySummary).toMatchObject({
      children: [{ name: 'Yassin', hasAccount: true }],
      registeredAccounts: 3,
      visits: 1,
      videoVisits: 1,
      calls: 1,
    });

    const familyId = [family.motherId, family.fatherId].sort().join('_');
    const file = await agent.get(`/api/admin/families/${familyId}`);
    expect(file.status).toBe(200);
    expect(file.body.data.visits).toHaveLength(1);
    expect(file.body.data.visits[0]).toMatchObject({
      childName: 'Yassin',
      parentName: 'Mona',
      mode: 'video',
      date: '2099-01-01',
    });
    expect(file.body.data.visits[0].callRoom).toBeUndefined();
    expect(file.body.data.calls).toHaveLength(1);
    expect(file.body.data.calls[0]).toMatchObject({
      participantName: 'Yassin',
      participantRole: 'child',
      type: 'audio',
    });
    expect(file.body.data.calls[0].endedAt).toBeDefined();
  });

  it('does not disclose files for malformed or unknown family ids', async () => {
    const agent = await createAdminAgent();
    expect((await agent.get('/api/admin/families/not-an-id')).status).toBe(404);
    expect((await agent.get('/api/admin/families/507f1f77bcf86cd799439011')).status).toBe(404);
  });
});
