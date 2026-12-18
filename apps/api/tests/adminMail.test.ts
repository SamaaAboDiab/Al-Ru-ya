import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { MailSettingsModel } from '../src/models/MailSettings';
import { OutboxModel } from '../src/models/Outbox';
import { UserModel } from '../src/models/User';
import { hashPassword } from '../src/modules/auth/auth.service';
import { hashNationalId } from '../src/modules/auth/nationalId';
import { loadStoredSmtpSettings } from '../src/utils/mailer';
import { openSecret, sealSecret } from '../src/utils/secretBox';
import { linkedFamily, useTestApp } from './helpers';

const ADMIN_ID = '507f1f77bcf86cd799439011';
const ADMIN_NATIONAL_ID = '29801011234567';
const NATIONAL_ID_SECRET = 'test-national-id-hmac-secret-long-enough';
const JWT_SECRET = 'test-secret-that-is-long-enough-for-validation';
const ctx = useTestApp({ ADMIN_USER_IDS: ADMIN_ID, NATIONAL_ID_HMAC_SECRET: NATIONAL_ID_SECRET });

async function adminAgent() {
  await UserModel.create({
    _id: ADMIN_ID,
    name: 'Admin',
    email: 'admin@example.com',
    passwordHash: await hashPassword('password123'),
    nationalIdHash: hashNationalId(ADMIN_NATIONAL_ID, NATIONAL_ID_SECRET),
    role: 'mother',
  });
  const agent = request.agent(ctx.app);
  expect((await agent.post('/api/auth/admin-login').send({ nationalId: ADMIN_NATIONAL_ID, password: 'password123' })).status).toBe(200);
  return agent;
}

const settings = { enabled: true, host: 'smtp.example.test', port: 587, user: 'mailer', pass: 'sup3r-secret', from: 'Ruya <no-reply@example.test>' };

describe('secret box', () => {
  it('round-trips and refuses another key', () => {
    const sealed = sealSecret('hello', 'key-one');
    expect(sealed).not.toContain('hello');
    expect(openSecret(sealed, 'key-one')).toBe('hello');
    expect(openSecret(sealed, 'key-two')).toBeNull();
  });
});

describe('admin mail settings', () => {
  it('is for the allowlisted admin only', async () => {
    const family = await linkedFamily(ctx.app, 'mailguard');
    expect((await request(ctx.app).get('/api/admin/mail')).status).toBe(401);
    expect((await family.mother.get('/api/admin/mail')).status).toBe(403);
    expect((await family.mother.put('/api/admin/mail').send(settings)).status).toBe(403);
    expect((await family.mother.post('/api/admin/mail/test').send({ to: 'a@example.com' })).status).toBe(403);
  });

  it('saves settings, encrypts the password and never returns it', async () => {
    const agent = await adminAgent();
    expect((await agent.get('/api/admin/mail')).body.data).toMatchObject({ source: 'none', hasPassword: false });

    const saved = await agent.put('/api/admin/mail').send(settings);
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({ source: 'database', host: 'smtp.example.test', hasPassword: true });
    expect(JSON.stringify(saved.body)).not.toContain('sup3r-secret');

    const row = await MailSettingsModel.findOne().select('+passEncrypted').lean();
    expect(row?.passEncrypted).toBeTruthy();
    expect(row?.passEncrypted).not.toContain('sup3r-secret');
    expect((await loadStoredSmtpSettings(JWT_SECRET))?.pass).toBe('sup3r-secret');

    // Leaving the password out keeps it; an empty one removes it.
    await agent.put('/api/admin/mail').send({ ...settings, pass: undefined, host: 'smtp2.example.test' });
    expect((await loadStoredSmtpSettings(JWT_SECRET))).toMatchObject({ host: 'smtp2.example.test', pass: 'sup3r-secret' });
    await agent.put('/api/admin/mail').send({ ...settings, pass: '' });
    expect((await agent.get('/api/admin/mail')).body.data.hasPassword).toBe(false);

    await agent.put('/api/admin/mail').send({ ...settings, enabled: false });
    expect((await agent.get('/api/admin/mail')).body.data.source).toBe('none');
    expect(await loadStoredSmtpSettings(JWT_SECRET)).toBeNull();
  });

  it('rejects invalid settings and reports a failing test send instead of throwing', async () => {
    const agent = await adminAgent();
    expect((await agent.put('/api/admin/mail').send({ ...settings, port: 0 })).status).toBe(400);
    expect((await agent.post('/api/admin/mail/test').send({ to: 'not-an-email' })).status).toBe(400);

    const none = await agent.post('/api/admin/mail/test').send({ to: 'me@example.com' });
    expect(none.body.data).toEqual({ sent: false, error: 'No mail provider is configured' });

    await agent.put('/api/admin/mail').send({ ...settings, host: '127.0.0.1', port: 1 });
    const failed = await agent.post('/api/admin/mail/test').send({ to: 'me@example.com' });
    expect(failed.status).toBe(200);
    expect(failed.body.data.sent).toBe(false);
    expect(failed.body.data.error).toBeTruthy();
  });

  it('lists failed emails and requeues the dead ones', async () => {
    const agent = await adminAgent();
    await OutboxModel.create({
      kind: 'email',
      payload: { to: 'new@example.com', subject: 'Welcome', text: 'x' },
      status: 'dead',
      attempts: 6,
      lastError: 'connect ECONNREFUSED',
      nextAttemptAt: new Date(),
      expireAt: new Date(Date.now() + 1e9),
    });
    const status = await agent.get('/api/admin/mail/status');
    expect(status.body.data.counts).toMatchObject({ dead: 1, pending: 0 });
    expect(status.body.data.failures[0]).toMatchObject({ to: 'new@example.com', lastError: 'connect ECONNREFUSED', status: 'dead' });

    const retry = await agent.post('/api/admin/mail/retry-dead');
    expect(retry.body.data.requeued).toBe(1);
    const row = await OutboxModel.findOne().lean();
    expect(row).toMatchObject({ status: 'pending', attempts: 0 });
    expect(row?.expireAt).toBeUndefined();
  });
});
