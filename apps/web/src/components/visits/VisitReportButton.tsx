'use client';

import { Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { Locale } from '@ruya/shared';
import { dictionaries } from '@/lib/i18n';

/** The report is built and signed off by the server (visits, change log, handoffs, calls) and downloaded as a PDF. */
export function VisitReportButton({ locale, childId }: { locale: Locale; childId: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const v = dictionaries[locale].visits;

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/children/${encodeURIComponent(childId)}/visits/report.pdf?locale=${locale}`, {
        credentials: 'same-origin',
      });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `visits-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-secondary visit-report-button" onClick={download} disabled={busy} aria-busy={busy}>
        {busy ? <Loader2 size={18} aria-hidden className="spin" /> : <Download size={18} aria-hidden />}
        {busy ? v.reportPreparing : v.printReport}
      </button>
      {failed && (
        <p role="alert" className="field-error">
          {v.reportFailed}
        </p>
      )}
    </>
  );
}
