import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { registerParent, useTestApp } from './helpers';

const ctx = useTestApp({ RATE_LIMIT_IN_TEST: 'true', TRUST_PROXY_HOPS: '1' });

const forgotFrom = (ip: string) =>
  request(ctx.app).post('/api/auth/forgot-password').set('X-Forwarded-For', ip).send({ email: 'x@example.com' });

describe('rate limits behind a proxy', () => {
  it('count each visitor separately, so one noisy address does not lock out the rest', async () => {
    for (let i = 0; i < 20; i++) expect((await forgotFrom('203.0.113.7')).status).toBe(204);
    expect((await forgotFrom('203.0.113.7')).status).toBe(429);
    expect((await forgotFrom('203.0.113.8')).status).toBe(204);
  });

  it('limits password guesses per address and email without blocking other emails', async () => {
    await registerParent(ctx.app);
    const guess = (email: string) =>
      request(ctx.app).post('/api/auth/login').set('X-Forwarded-For', '198.51.100.9').send({ email, password: 'wrong-password' });
    for (let i = 0; i < 10; i++) expect((await guess('mona@example.com')).status).toBe(401);
    expect((await guess('mona@example.com')).status).toBe(429);
    expect((await guess('other@example.com')).status).toBe(401);
  });

  it('limits password guesses per national ID too, whatever numerals are typed', async () => {
    const guess = (nationalId: string) =>
      request(ctx.app).post('/api/auth/login').set('X-Forwarded-For', '198.51.100.20').send({ nationalId, password: 'wrong-password' });
    const target = '29901011234567';
    const arabic = target.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
    for (let i = 0; i < 5; i++) expect((await guess(target)).status).toBe(401);
    for (let i = 0; i < 5; i++) expect((await guess(arabic)).status).toBe(401);
    expect((await guess(target)).status).toBe(429);
    // A different ID from the same address still gets its own allowance.
    expect((await guess('29901011234568')).status).toBe(401);
  });
});

describe('sessions', () => {
  it('stop working everywhere after "sign out of all devices"', async () => {
    const { agent } = await registerParent(ctx.app);
    const second = request.agent(ctx.app);
    await second.post('/api/auth/login').send({ email: 'mona@example.com', password: 'password123' });
    expect((await second.get('/api/auth/me')).status).toBe(200);

    expect((await agent.post('/api/auth/logout-all')).status).toBe(204);
    expect((await second.get('/api/auth/me')).status).toBe(401);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('are revoked when the password is reset', async () => {
    const { agent } = await registerParent(ctx.app);
    await request(ctx.app).post('/api/auth/forgot-password').send({ email: 'mona@example.com' });
    const token = ctx.mails[0].text.match(/\/reset-password\/([\w-]+)/)![1];
    await request(ctx.app).post('/api/auth/reset-password').send({ token, password: 'brand-new-pass' });

    expect((await agent.get('/api/auth/me')).status).toBe(401);
    const fresh = request.agent(ctx.app);
    expect((await fresh.post('/api/auth/login').send({ email: 'mona@example.com', password: 'brand-new-pass' })).status).toBe(200);
    expect((await fresh.get('/api/auth/me')).status).toBe(200);
  });
});
