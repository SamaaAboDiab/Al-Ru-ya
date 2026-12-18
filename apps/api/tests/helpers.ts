import { afterAll, afterEach, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { computeCheckDigit } from '@ruya/shared';
import { loadConfig } from '../src/config';
import { createApp } from '../src/app';
import { createLogger } from '../src/utils/logger';
import type { MailMessage } from '../src/utils/mailer';
import type { BlobStore } from '../src/utils/blobStore';

let mongo: MongoMemoryServer;

/** `env` adds settings, e.g. Google credentials, on top of the test defaults. */
export function useTestApp(env: Record<string, string> = {}, blobs: BlobStore | null = null) {
  const ctx = { mails: [] } as unknown as { app: ReturnType<typeof createApp>; mails: MailMessage[] };

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create();
    await mongoose.connect(mongo.getUri());
    await mongoose.connection.syncIndexes();
    const config = loadConfig({
      NODE_ENV: 'test',
      MONGODB_URI: mongo.getUri(),
      JWT_SECRET: 'test-secret-that-is-long-enough-for-validation',
      ...env,
    });
    ctx.app = createApp(
      config,
      createLogger('silent', false),
      {
        send: async (message) => {
          ctx.mails.push(message);
        },
      },
      undefined,
      blobs,
    );
  });

  afterEach(async () => {
    ctx.mails.length = 0;
    await Promise.all(
      Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})),
    );
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongo.stop();
  });

  return ctx;
}

/** A YYYY-MM-DD birth date for someone who turns `years` old `offsetDays` from today. */
export function birthDateForAge(years: number, offsetDays = 0) {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

let serial = 0;

/** A national ID that reads as valid, unique per call. `birthDate` is YYYY-MM-DD. */
export function nationalIdFor(birthDate: string, gender: 'male' | 'female' = 'male', governorate = '01') {
  serial = (serial + 1) % 1000;
  const [year, month, day] = birthDate.split('-');
  const century = Number(year) >= 2000 ? '3' : '2';
  const genderDigit = gender === 'male' ? '1' : '2';
  const first13 = `${century}${year.slice(2)}${month}${day}${governorate}${String(serial).padStart(3, '0')}${genderDigit}`;
  return `${first13}${computeCheckDigit(first13)}`;
}

/** The body for POST /api/auth/signup (the last step for link, Google and phone sign-ups). */
export function signupBody(role: 'mother' | 'father' = 'mother', extra: Record<string, unknown> = {}) {
  return {
    name: role === 'mother' ? 'سارة أحمد محمد علي' : 'علي أحمد محمد حسن',
    role,
    nationalId: nationalIdFor('1992-02-02', role === 'father' ? 'male' : 'female'),
    primaryPhone: '01001234567',
    ...extra,
  };
}

export const FOUR_PART_NAME ='ياسين أحمد محمد علي';

/** The body for POST /api/children: a four-part name and a national ID for a child of this age. */
export function childPayload(age: number, offsetDays = 0, overrides: Record<string, unknown> = {}) {
  return {
    name: FOUR_PART_NAME,
    nationalId: nationalIdFor(birthDateForAge(age, offsetDays)),
    ...overrides,
  };
}

/** Mother + father (linked by invitation) + a 12-year-old child with a login. */
export async function linkedFamily(app: ReturnType<typeof createApp>, tag = '') {
  const { agent: mother, res: m } = await registerParent(app, { name: 'منى أحمد محمد علي', email: `mona${tag}@example.com` });
  const created = await mother.post('/api/children').send(childPayload(12));
  const childId = created.body.data.id as string;

  const invite = await mother.post(`/api/children/${childId}/invitations`).send({ email: `ali${tag}@example.com` });
  const token = invite.body.data.inviteUrl.split('/invite/')[1];
  const { agent: father, res: f } = await registerParent(app, {
    name: 'علي أحمد محمد حسن',
    email: `ali${tag}@example.com`,
    role: 'father',
  });
  await father.post(`/api/invitations/${token}/accept`);

  await mother.post(`/api/children/${childId}/account`).send({ email: `kid${tag}@example.com`, password: 'kidpass123' });
  const kid = request.agent(app);
  await kid.post('/api/auth/login').send({ email: `kid${tag}@example.com`, password: 'kidpass123' });

  return { mother, father, kid, childId, motherId: m.body.data.id as string, fatherId: f.body.data.id as string };
}

export async function registerParent(
  app: ReturnType<typeof createApp>,
  overrides: Partial<{
    name: string;
    email: string;
    password: string;
    role: string;
    nationalId: string;
    primaryPhone: string;
    secondaryPhone: string;
    residence: { governorate: string; address: string };
  }> = {},
) {
  const testNationalId = `9${String(++nextTestNationalId).padStart(13, '0')}`;
  const agent = request.agent(app);
  const role = overrides.role ?? 'mother';
  const res = await agent.post('/api/auth/register').send({
    name: 'منى أحمد محمد علي',
    email: 'mona@example.com',
    password: 'password123',
    role,
    nationalId: nationalIdFor('1990-01-01', role === 'father' ? 'male' : 'female'),
    primaryPhone: '01001234567',
    ...overrides,
  });
  return { agent, res };
}

let nextTestNationalId = 0;
