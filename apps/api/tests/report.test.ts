import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { CallSessionModel } from '../src/models/CallSession';
import { callMinutes } from '../src/modules/visits/report.pdf';
import { linkedFamily, registerParent, useTestApp } from './helpers';

const ctx = useTestApp();
const today = () => new Date().toISOString().slice(0, 10);

describe('visits report PDF', () => {
  it('gives family members a PDF with visits and calls, and nobody else', async () => {
    const f = await linkedFamily(ctx.app, 'rep');
    const res = await f.kid
      .post(`/api/children/${f.childId}/visits`)
      .send({ parentId: f.fatherId, mode: 'video', date: today(), startTime: '10:00' });
    expect(res.status).toBe(201);
    const visitId = res.body.data.id as string;
    await CallSessionModel.create({
      visit: visitId,
      child: f.childId,
      user: f.fatherId,
      participantName: 'Dad',
      participantRole: 'father',
      type: 'video',
      startedAt: new Date('2026-01-01T10:00:00Z'),
      endedAt: new Date('2026-01-01T10:12:00Z'),
      source: 'server',
    });

    const url = `/api/children/${f.childId}/visits/report.pdf`;
    for (const who of [f.father, f.kid]) {
      for (const locale of ['ar', 'en']) {
        const pdf = await who.get(`${url}?locale=${locale}`).buffer(true).parse((r, cb) => {
          const chunks: Buffer[] = [];
          r.on('data', (c: Buffer) => chunks.push(c));
          r.on('end', () => cb(null, Buffer.concat(chunks)));
        });
        expect(pdf.status).toBe(200);
        expect(pdf.headers['content-type']).toContain('application/pdf');
        expect(pdf.headers['content-disposition']).toContain('attachment');
        const body = pdf.body as Buffer;
        expect(body.subarray(0, 5).toString()).toBe('%PDF-');
        expect(body.length).toBeGreaterThan(5000);
        if (process.env.REPORT_OUT && who === f.father) writeFileSync(`${process.env.REPORT_OUT}-${locale}.pdf`, body);
      }
    }

    const { agent: stranger } = await registerParent(ctx.app, { email: 'stranger-rep@example.com' });
    expect((await stranger.get(url)).status).toBe(404);
    expect((await request(ctx.app).get(url)).status).toBe(401);
  });

  it('measures call length only when the call has ended', () => {
    expect(callMinutes({ startedAt: '2026-01-01T10:00:00Z', endedAt: '2026-01-01T10:12:00Z' })).toBe(12);
    expect(callMinutes({ startedAt: '2026-01-01T10:00:00Z' })).toBeNull();
  });
});
