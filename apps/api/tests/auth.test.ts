import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { UserModel } from '../src/models/User';
import { nationalIdFor, registerParent, useTestApp } from './helpers';

const ctx = useTestApp();

describe('registration identity rules', () => {
  it('requires a four-part name made of letters, each part at least three letters', async () => {
    const cases: [string, string][] = [
      ['منى أحمد محمد', 'NAME_NOT_FOUR_PARTS'],
      ['منى أحمد محمد 3لي', 'NAME_HAS_DIGITS'],
      ['منى أحمد محمد عل', 'NAME_PART_TOO_SHORT'],
      ['منى أحمد محمد علي!', 'NAME_INVALID_CHARS'],
    ];
    for (const [name, code] of cases) {
      const { res } = await registerParent(ctx.app, { name });
      expect(res.status).toBe(400);
      expect(res.body.error.fields.name).toBe(code);
    }
  });

  it('rejects a mother whose ID says male, and a father whose ID says female', async () => {
    const mother = await registerParent(ctx.app, { nationalId: nationalIdFor('1990-01-01', 'male') });
    expect(mother.res.body.error.fields.nationalId).toBe('NATIONAL_ID_ROLE_MISMATCH');
    const father = await registerParent(ctx.app, { role: 'father', nationalId: nationalIdFor('1990-01-01', 'female') });
    expect(father.res.body.error.fields.nationalId).toBe('NATIONAL_ID_ROLE_MISMATCH');
  });

  it('refuses a national ID that is already registered', async () => {
    const nationalId = nationalIdFor('1990-01-01', 'female');
    expect((await registerParent(ctx.app, { nationalId })).res.status).toBe(201);
    const again = await registerParent(ctx.app, { email: 'other@example.com', nationalId });
    expect(again.res.status).toBe(409);
    expect(again.res.body.error.code).toBe('NATIONAL_ID_TAKEN');
  });

  it('needs a main phone, and an extra one must differ from it', async () => {
    const none = await registerParent(ctx.app, { primaryPhone: '' });
    expect(none.res.body.error.fields.primaryPhone).toBe('PHONE_INVALID');
    const same = await registerParent(ctx.app, { secondaryPhone: '+20 100 123 4567' });
    expect(same.res.body.error.fields.secondaryPhone).toBe('PHONE_SECONDARY_SAME');
    const ok = await registerParent(ctx.app, { secondaryPhone: '01212345678' });
    expect(ok.res.status).toBe(201);
    expect(ok.res.body.data).toMatchObject({ primaryPhone: '+201001234567', secondaryPhone: '+201212345678' });
  });

  it('asks for an address when the ID says born abroad, and keeps one when living elsewhere', async () => {
    const abroad = nationalIdFor('1990-01-01', 'female', '88');
    const missing = await registerParent(ctx.app, { nationalId: abroad });
    expect(missing.res.body.error.fields.residence).toBe('RESIDENCE_REQUIRED');
    const given = await registerParent(ctx.app, {
      nationalId: abroad,
      residence: { governorate: '21', address: '12 شارع النيل، الجيزة' },
    });
    expect(given.res.status).toBe(201);
    expect(given.res.body.data.residence).toEqual({ governorate: '21', address: '12 شارع النيل، الجيزة' });
  });
});

describe('US-01 parent registration', () => {
  it('registers a mother, signs her in, and returns her role', async () => {
    const { agent, res } = await registerParent(ctx.app);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      success: true,
      data: { name: 'منى أحمد محمد علي', email: 'mona@example.com', role: 'mother', locale: 'ar' },
    });
    // The ID is stored and used, but only a masked copy ever leaves the server.
    expect(res.body.data.nationalIdMasked).toMatch(/^2900•+\d$/);
    expect(res.body.data).toMatchObject({ gender: 'female', birthDate: '1990-01-01', governorateCode: '01' });
    expect(res.body.data.nationalId).toBeUndefined();
    expect(res.body.data.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/ruya_token=.+HttpOnly/i);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.role).toBe('mother');
  });

  it('stores the password hashed, never in plain text', async () => {
    await registerParent(ctx.app);
    const user = await UserModel.findOne({ email: 'mona@example.com' }).select('+passwordHash').lean();
    expect(user?.passwordHash).toBeDefined();
    expect(user?.passwordHash).not.toBe('password123');
    expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('stores a required national ID as a keyed fingerprint and rejects duplicate IDs', async () => {
    const validId = nationalIdFor('1990-01-01', 'female');
    const arabicId = validId.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    const first = await request(ctx.app).post('/api/auth/register').send({
      name: 'منى أحمد محمد علي',
      email: 'national-id@example.com',
      password: 'password123',
      role: 'mother',
      nationalId: arabicId,
      primaryPhone: '01001234567',
    });
    expect(first.status).toBe(201);
    expect(JSON.stringify(first.body)).not.toMatch(new RegExp(`[٠-٩]{14}|${validId}`));
    expect(first.body.data.hasNationalId).toBe(true);

    const stored = await UserModel.findOne({ email: 'national-id@example.com' }).select('+nationalIdHash').lean();
    expect(stored?.nationalIdHash).toMatch(/^[a-f\d]{64}$/);

    const nationalIdLogin = await request(ctx.app).post('/api/auth/login').send({
      nationalId: arabicId,
      password: 'password123',
    });
    expect(nationalIdLogin.status).toBe(200);
    expect(nationalIdLogin.body.data.id).toBe(first.body.data.id);

    const duplicate = await request(ctx.app).post('/api/auth/register').send({
      name: 'سارة أحمد محمد علي',
      email: 'another-parent@example.com',
      password: 'password123',
      role: 'mother',
      nationalId: validId,
      primaryPhone: '01001234568',
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('NATIONAL_ID_TAKEN');
  });

  it('rejects a duplicate email, regardless of case', async () => {
    await registerParent(ctx.app);
    const { res } = await registerParent(ctx.app, { email: 'MONA@example.com', role: 'father' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('only allows the mother or father role at sign-up', async () => {
    const { res } = await registerParent(ctx.app, { role: 'child' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.body.error.fields.role).toBeDefined();
  });

  it('rejects a short password and a bad email with field errors', async () => {
    const { res } = await registerParent(ctx.app, { email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toMatchObject({
      email: 'EMAIL_INVALID',
      password: 'PASSWORD_TOO_SHORT',
    });
  });

  it('requires a valid national ID during registration', async () => {
    const res = await request(ctx.app).post('/api/auth/register').send({
      name: 'No ID',
      email: 'no-id@example.com',
      password: 'password123',
      role: 'mother',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.fields.nationalId).toBe('NATIONAL_ID_INVALID');
  });

  it('ignores fields that are not in the schema', async () => {
    const { res } = await registerParent(ctx.app);
    expect(res.status).toBe(201);
    const extra = await request(ctx.app).post('/api/auth/register').send({
      name: 'ياسر أحمد محمد علي',
      email: 'x@example.com',
      password: 'password123',
      role: 'father',
      nationalId: nationalIdFor('1988-03-04', 'male'),
      primaryPhone: '01112345678',
      passwordHash: 'evil',
    });
    expect(extra.status).toBe(201);
    const user = await UserModel.findOne({ email: 'x@example.com' }).select('+passwordHash').lean();
    expect(user?.passwordHash).not.toBe('evil');
  });
});

describe('login', () => {
  it('signs in with the right password', async () => {
    await registerParent(ctx.app, { role: 'father', email: 'ali@example.com' });
    const res = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'Ali@Example.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('father');
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await registerParent(ctx.app);
    const wrong = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'mona@example.com', password: 'wrong-password' });
    const unknown = await request(ctx.app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknown.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('requires a session for /me and clears it on logout', async () => {
    expect((await request(ctx.app).get('/api/auth/me')).status).toBe(401);

    const { agent } = await registerParent(ctx.app);
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});
