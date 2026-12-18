'use client';

import { useState, type FormEvent } from 'react';
import type { AdminMailSettingsDTO, AdminMailStatusDTO, Locale } from '@ruya/shared';
import { Field } from '@/components/Field';
import { apiGet, apiPost, apiRequest } from '@/lib/client';
import { dictionaries, formatNumber } from '@/lib/i18n';

type Props = { initial: AdminMailSettingsDTO; status: AdminMailStatusDTO; locale: Locale };

export function AdminMailForm({ initial, status: initialStatus, locale }: Props) {
  const t = dictionaries[locale].admin.mail;
  const [settings, setSettings] = useState(initial);
  const [status, setStatus] = useState(initialStatus);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [host, setHost] = useState(initial.host);
  const [port, setPort] = useState(String(initial.port));
  const [user, setUser] = useState(initial.user);
  const [pass, setPass] = useState('');
  const [clearPass, setClearPass] = useState(false);
  const [from, setFrom] = useState(initial.from);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [testTo, setTestTo] = useState('');
  const [testMessage, setTestMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function refreshStatus() {
    const next = await apiGet<AdminMailStatusDTO>('/api/admin/mail/status');
    if (next.ok) setStatus(next.data);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    const result = await apiRequest<AdminMailSettingsDTO>('PUT', '/api/admin/mail', {
      enabled,
      host,
      port: Number(port),
      user,
      from,
      ...(clearPass ? { pass: '' } : pass ? { pass } : {}),
    });
    setBusy(false);
    if (result.ok) {
      setSettings(result.data);
      setPass('');
      setClearPass(false);
      setMessage({ ok: true, text: t.saved });
    } else {
      setMessage({ ok: false, text: t.saveError });
    }
  }

  async function sendTest(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setTestMessage(null);
    const result = await apiPost<{ sent: boolean; error?: string }>('/api/admin/mail/test', { to: testTo });
    setBusy(false);
    if (!result.ok) setTestMessage({ ok: false, text: t.testFail(result.code) });
    else if (result.data.sent) setTestMessage({ ok: true, text: t.testOk });
    else setTestMessage({ ok: false, text: t.testFail(result.data.error ?? '') });
  }

  async function retryDead() {
    setBusy(true);
    const result = await apiPost<{ requeued: number }>('/api/admin/mail/retry-dead');
    if (result.ok) setTestMessage({ ok: true, text: t.retried(formatNumber(result.data.requeued, locale)) });
    await refreshStatus();
    setBusy(false);
  }

  return (
    <>
      {settings.source === 'none' && <p className="admin-data-error" role="alert">{t.noneWarning}</p>}
      {status.counts.dead > 0 && (
        <p className="admin-data-error" role="alert">{t.deadWarning(formatNumber(status.counts.dead, locale))}</p>
      )}
      <p className="admin-data-notice">
        {t.sourceLabel}: {t.sources[settings.source]}
      </p>

      <form className="card" onSubmit={save}>
        <label className="field-check">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> {t.enabled}
        </label>
        <Field label={t.host} value={host} onChange={(e) => setHost(e.target.value)} dir="ltr" required autoComplete="off" />
        <Field label={t.port} value={port} onChange={(e) => setPort(e.target.value)} dir="ltr" inputMode="numeric" required />
        <Field label={t.user} value={user} onChange={(e) => setUser(e.target.value)} dir="ltr" autoComplete="off" />
        <Field
          label={t.pass}
          type="password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          dir="ltr"
          autoComplete="new-password"
          hint={settings.hasPassword ? t.passSaved : undefined}
        />
        {settings.hasPassword && (
          <label className="field-check">
            <input type="checkbox" checked={clearPass} onChange={(e) => setClearPass(e.target.checked)} /> {t.clearPass}
          </label>
        )}
        <Field label={t.from} hint={t.fromHint} value={from} onChange={(e) => setFrom(e.target.value)} dir="ltr" required />
        <button className="btn btn-primary" type="submit" disabled={busy}>{t.save}</button>
        {message && <p role="status" className={message.ok ? 'field-hint' : 'field-error'}>{message.text}</p>}
      </form>

      <form className="card" onSubmit={sendTest}>
        <h2 className="section-title">{t.testTitle}</h2>
        <Field label={t.testTo} type="email" value={testTo} onChange={(e) => setTestTo(e.target.value)} dir="ltr" required />
        <button className="btn btn-secondary" type="submit" disabled={busy}>{t.testSend}</button>
        {testMessage && <p role="status" className={testMessage.ok ? 'field-hint' : 'field-error'}>{testMessage.text}</p>}
      </form>

      <section className="card" aria-label={t.statusTitle}>
        <h2 className="section-title">{t.statusTitle}</h2>
        <p>
          {t.pending}: {formatNumber(status.counts.pending, locale)} · {t.dead}: {formatNumber(status.counts.dead, locale)} · {t.done}:{' '}
          {formatNumber(status.counts.done, locale)}
        </p>
        {status.failures.length === 0 ? (
          <p>{t.noFailures}</p>
        ) : (
          <ul>
            {status.failures.map((failure) => (
              <li key={failure.id}>
                <span dir="ltr">{t.failureLine(failure.to, formatNumber(failure.attempts, locale))}</span>
                <br />
                <small dir="ltr">{failure.lastError}</small>
              </li>
            ))}
          </ul>
        )}
        {status.counts.dead > 0 && (
          <button className="btn btn-secondary" type="button" onClick={retryDead} disabled={busy}>
            {t.retryDead}
          </button>
        )}
      </section>
    </>
  );
}
