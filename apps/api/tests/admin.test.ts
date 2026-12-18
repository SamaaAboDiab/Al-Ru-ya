import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AdminAccessModel } from '../src/models/AdminAccess';
import { UserModel } from '../src/models/User';
import { hashPassword } from '../src/modules/auth/auth.service';
import { hashNationalId } from '../src/modules/auth/nationalId';
import { linkedFamily, nationalIdFor, useTestApp } from './helpers';

const ADMIN_ID = '507f1f77bcf86cd799439011';
const ADMIN_NATIONAL_ID = '29801011234567';
const NATIONAL_ID_SECRET = 'test-national-id-hmac-secret-long-enough';
const ctx = useTestApp({
  ADMIN_USER_IDS: ADMIN_ID,
  NATIONAL_ID_HMAC_SECRET: NATIONAL_ID_SECRET,
});

async function createAdminAgent() {
  await UserModel.create({
    _id: ADMIN_ID,
    name: 'Admin',
    email: 'admin@example.com',
    passwordHash: await hashPassword('password123'),
    nationalIdHash: hashNationalId(ADMIN_NATIONAL_ID, NATIONAL_ID_SECRET),
    role: 'mother',
  });
  const agent = request.agent(ctx.app);
  const res = await agent.post('/api/auth/admin-login').send({ nationalId: ADMIN_NATIONAL_ID, password: 'password123' });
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
      children: [{ name: 'ياسين أحمد محمد علي', hasAccount: true }],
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
      childName: 'ياسين أحمد محمد علي',
      parentName: 'منى أحمد محمد علي',
      mode: 'video',
      date: '2099-01-01',
    });
    expect(file.body.data.visits[0].callRoom).toBeUndefined();
    expect(file.body.data.calls).toHaveLength(1);
    expect(file.body.data.calls[0]).toMatchObject({
      participantName: 'ياسين أحمد محمد علي',
      participantRole: 'child',
      type: 'audio',
    });
    expect(file.body.data.calls[0].endedAt).toBeDefined();
  });

  it('writes down every look at family data and pages the family list', async () => {
    await linkedFamily(ctx.app, 'one');
    await linkedFamily(ctx.app, 'two');
    const agent = await createAdminAgent();

    const firstPage = await agent.get('/api/admin/dashboard?page=1&limit=1');
    expect(firstPage.body.data.families).toHaveLength(1);
    expect(firstPage.body.data.pagination).toEqual({ page: 1, limit: 1, total: 2, pages: 2 });
    const secondPage = await agent.get('/api/admin/dashboard?page=2&limit=1');
    expect(secondPage.body.data.families).toHaveLength(1);
    expect(secondPage.body.data.families[0].id).not.toBe(firstPage.body.data.families[0].id);
    expect(firstPage.body.data.metrics.families).toBe(2);

    await agent.get(`/api/admin/families/${firstPage.body.data.families[0].id}`);
    const log = await AdminAccessModel.find().sort({ at: 1 }).lean();
    expect(log.map((entry) => entry.action)).toEqual(['dashboard', 'dashboard', 'family']);
    expect(log[2].target).toBe(firstPage.body.data.families[0].id);
    expect(String(log[0].admin)).toBe(ADMIN_ID);

    // Someone who is not an admin leaves no trace and sees nothing.
    const before = await AdminAccessModel.countDocuments();
    await request(ctx.app).get('/api/admin/dashboard');
    expect(await AdminAccessModel.countDocuments()).toBe(before);
  });

  it('does not disclose files for malformed or unknown family ids', async () => {
    const agent = await createAdminAgent();
    expect((await agent.get('/api/admin/families/not-an-id')).status).toBe(404);
    expect((await agent.get('/api/admin/families/507f1f77bcf86cd799439011')).status).toBe(404);
  });

  it('lets parents save an optional national ID and admins search by it without exposing the number', async () => {
    const family = await linkedFamily(ctx.app, 'national-id');
    const nationalId = nationalIdFor('1991-02-03', 'female');
    const arabicNationalId = nationalId.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    const saved = await family.mother.put('/api/auth/me/national-id').send({ nationalId });
    expect(saved.status).toBe(200);
    expect(saved.body.data.hasNationalId).toBe(true);

    const storedUser = await UserModel.findById(family.motherId).select('+nationalIdHash').lean();
    expect(storedUser?.nationalIdHash).toMatch(/^[a-f\d]{64}$/);
    expect(storedUser?.nationalIdHash).not.toBe(nationalId);
    const profile = await family.mother.get('/api/auth/me');
    expect(profile.body.data.hasNationalId).toBe(true);
    expect(profile.body.data.nationalId).toBeUndefined();
    // Saved later from settings, it stores the same identity fields as at sign-up.
    expect(profile.body.data).toMatchObject({ gender: 'female', birthDate: '1991-02-03' });
    expect(profile.body.data.nationalIdMasked).toMatch(/^2910•+\d$/);
    // A father cannot save an ID that reads as female.
    const wrongRole = await family.father.put('/api/auth/me/national-id').send({ nationalId: nationalIdFor('1991-02-03', 'female', '02') });
    expect(wrongRole.status).toBe(400);
    expect(wrongRole.body.error.fields.nationalId).toBe('NATIONAL_ID_ROLE_MISMATCH');

    const admin = await createAdminAgent();
    const search = await admin.post('/api/admin/families/search-by-national-id').send({ nationalId });
    expect(search.status).toBe(200);
    expect(search.body.data.familyIds).toEqual([[family.motherId, family.fatherId].sort().join('_')]);
    expect(JSON.stringify(search.body)).not.toContain(nationalId);
    const arabicDigitSearch = await admin.post('/api/admin/families/search-by-national-id').send({
      nationalId: arabicNationalId,
    });
    expect(arabicDigitSearch.body.data.familyIds).toEqual(search.body.data.familyIds);

    const duplicate = await family.father.put('/api/auth/me/national-id').send({ nationalId });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('NATIONAL_ID_TAKEN');
    expect((await family.kid.put('/api/auth/me/national-id').send({ nationalId })).status).toBe(403);
    expect((await family.mother.put('/api/auth/me/national-id').send({ nationalId: '123' })).status).toBe(400);

    expect((await family.mother.delete('/api/auth/me/national-id')).status).toBe(204);
    const cleared = await family.mother.get('/api/auth/me');
    expect(cleared.body.data.hasNationalId).toBeUndefined();
    expect(cleared.body.data.gender).toBeUndefined();
    expect(cleared.body.data.nationalIdMasked).toBeUndefined();
    const noMatch = await admin.post('/api/admin/families/search-by-national-id').send({ nationalId });
    expect(noMatch.body.data.familyIds).toEqual([]);
  });
});
