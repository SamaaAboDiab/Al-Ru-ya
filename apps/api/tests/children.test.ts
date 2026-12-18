import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { FOUR_PART_NAME, childPayload, nationalIdFor, registerParent, useTestApp } from './helpers';

const ctx = useTestApp();

async function parentWithChild(age: number, offsetDays = 0) {
  const { agent } = await registerParent(ctx.app);
  const res = await agent.post('/api/children').send(childPayload(age, offsetDays));
  expect(res.status).toBe(201);
  return { agent, childId: res.body.data.id as string };
}

const childPayloadWithName = (name: string) => childPayload(6, 0, { name });
const childLogin = { email: 'yassin@example.com', password: 'kidpass123' };

describe('child profiles', () => {
  it('lets a parent add a child of any age and list them', async () => {
    const { agent } = await parentWithChild(6);
    const list = await agent.get('/api/children');
    expect(list.status).toBe(200);
    expect(list.body.data).toEqual([
      expect.objectContaining({ name: FOUR_PART_NAME, hasAccount: false }),
    ]);
  });

  it('reads birth date, gender and governorate from the national ID', async () => {
    const { agent } = await registerParent(ctx.app);
    const res = await agent
      .post('/api/children')
      .send({ name: FOUR_PART_NAME, nationalId: nationalIdFor('2015-05-20', 'female', '21') });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ birthDate: '2015-05-20', gender: 'female', governorateCode: '21' });
    expect(res.body.data.nationalIdMasked).toMatch(/^3150•+\d$/);
  });

  it('rejects a national ID with a future birth date, a bad governorate, or the wrong length', async () => {
    const { agent } = await registerParent(ctx.app);
    const future = await agent.post('/api/children').send({ name: FOUR_PART_NAME, nationalId: '32901010100011' });
    expect(future.body.error.fields.nationalId).toBe('NATIONAL_ID_DATE_INVALID');
    const governorate = await agent.post('/api/children').send({ name: FOUR_PART_NAME, nationalId: '31501019900011' });
    expect(governorate.body.error.fields.nationalId).toBe('NATIONAL_ID_GOVERNORATE_INVALID');
    const short = await agent.post('/api/children').send({ name: FOUR_PART_NAME, nationalId: '123' });
    expect(short.body.error.fields.nationalId).toBe('NATIONAL_ID_INVALID');
  });

  it('refuses a name that is not four parts', async () => {
    const { agent } = await registerParent(ctx.app);
    const res = await agent.post('/api/children').send(childPayloadWithName('ياسين أحمد'));
    expect(res.status).toBe(400);
    expect(res.body.error.fields.name).toBe('NAME_NOT_FOUR_PARTS');
  });

  it('refuses a national ID that already belongs to another child', async () => {
    const { agent } = await registerParent(ctx.app);
    const payload = childPayload(8);
    expect((await agent.post('/api/children').send(payload)).status).toBe(201);
    const again = await agent.post('/api/children').send(payload);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('NATIONAL_ID_TAKEN');
  });
});

describe('US-02 child account', () => {
  it('creates a login for a child who is 10 today', async () => {
    const { agent, childId } = await parentWithChild(10);
    const res = await agent.post(`/api/children/${childId}/account`).send(childLogin);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ role: 'child', childId, email: childLogin.email });

    const child = await agent.get(`/api/children/${childId}`);
    expect(child.body.data.hasAccount).toBe(true);
  });

  it('refuses when the child turns 10 tomorrow, and keeps the profile', async () => {
    const { agent, childId } = await parentWithChild(10, 1);
    const res = await agent.post(`/api/children/${childId}/account`).send(childLogin);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('CHILD_TOO_YOUNG');

    const child = await agent.get(`/api/children/${childId}`);
    expect(child.status).toBe(200);
    expect(child.body.data.hasAccount).toBe(false);
  });

  it('allows only one account per child', async () => {
    const { agent, childId } = await parentWithChild(12);
    await agent.post(`/api/children/${childId}/account`).send(childLogin);
    const again = await agent
      .post(`/api/children/${childId}/account`)
      .send({ email: 'other@example.com', password: 'kidpass123' });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CHILD_ACCOUNT_EXISTS');
  });

  it('rejects an email that is already used', async () => {
    const { agent, childId } = await parentWithChild(12);
    const res = await agent
      .post(`/api/children/${childId}/account`)
      .send({ email: 'mona@example.com', password: 'kidpass123' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });
});

describe('US-03 child sign-in', () => {
  it('signs the child in to their own profile only', async () => {
    const { agent, childId } = await parentWithChild(11);
    await agent.post(`/api/children/${childId}/account`).send(childLogin);

    const kid = request.agent(ctx.app);
    const login = await kid.post('/api/auth/login').send(childLogin);
    expect(login.status).toBe(200);
    expect(login.body.data).toMatchObject({ role: 'child', childId });

    expect((await kid.get(`/api/children/${childId}`)).status).toBe(200);
  });

  it('returns 403 when a child calls parent endpoints', async () => {
    const { agent, childId } = await parentWithChild(11);
    await agent.post(`/api/children/${childId}/account`).send(childLogin);
    const kid = request.agent(ctx.app);
    await kid.post('/api/auth/login').send(childLogin);

    const list = await kid.get('/api/children');
    expect(list.status).toBe(403);
    expect(list.body.error.code).toBe('FORBIDDEN');
    expect((await kid.post('/api/children').send(childPayload(9))).status).toBe(403);
    expect((await kid.post(`/api/children/${childId}/account`).send(childLogin)).status).toBe(403);
  });
});

describe('US-05 data isolation', () => {
  it('hides a child from a parent who is not linked to them', async () => {
    const { childId } = await parentWithChild(11);
    const { agent: stranger } = await registerParent(ctx.app, {
      email: 'stranger@example.com',
      role: 'father',
    });

    expect((await stranger.get('/api/children')).body.data).toEqual([]);
    expect((await stranger.get(`/api/children/${childId}`)).status).toBe(404);
    const takeover = await stranger.post(`/api/children/${childId}/account`).send(childLogin);
    expect(takeover.status).toBe(404);
  });

  it('keeps siblings apart', async () => {
    const { agent } = await registerParent(ctx.app);
    const a = await agent.post('/api/children').send(childPayload(12));
    const b = await agent.post('/api/children').send(childPayload(11));
    await agent.post(`/api/children/${a.body.data.id}/account`).send(childLogin);

    const adam = request.agent(ctx.app);
    await adam.post('/api/auth/login').send(childLogin);
    expect((await adam.get(`/api/children/${a.body.data.id}`)).status).toBe(200);
    expect((await adam.get(`/api/children/${b.body.data.id}`)).status).toBe(404);
  });

  it('treats a malformed id as not found', async () => {
    const { agent } = await registerParent(ctx.app);
    expect((await agent.get('/api/children/not-an-id')).status).toBe(404);
  });
});
