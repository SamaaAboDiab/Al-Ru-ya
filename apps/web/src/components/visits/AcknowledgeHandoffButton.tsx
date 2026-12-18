'use client';

import { CircleCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { Locale, VisitDTO, VisitHandoffAction } from '@ruya/shared';
import { FormAlert } from '@/components/FormAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { useApiForm } from '@/lib/useApiForm';

/** The other parent, or the child, confirms a recorded pick-up or drop-off. */
export function AcknowledgeHandoffButton({
  locale,
  childId,
  visitId,
  action,
}: {
  locale: Locale;
  childId: string;
  visitId: string;
  action: VisitHandoffAction;
}) {
  const t = dictionaries[locale];
  const router = useRouter();
  const { pending, formError, submit } = useApiForm<VisitDTO>(locale);

  async function acknowledge() {
    const result = await submit(`/api/children/${childId}/visits/${visitId}/handoffs/ack`, { action });
    if (result.ok) router.refresh();
  }

  return (
    <div className="stack">
      {formError && <FormAlert>{formError}</FormAlert>}
      <SubmitButton type="button" className="btn btn-secondary btn-sm" loading={pending} onClick={acknowledge}>
        <CircleCheck size={16} aria-hidden />
        {t.visits.handoffs.acknowledge}
      </SubmitButton>
    </div>
  );
}