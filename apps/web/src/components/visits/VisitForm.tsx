'use client';

import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { LOCATION_MAX_LENGTH, todayIn, type Locale, type ParentSummary, type VisitDTO } from '@ruya/shared';
import { PickerField } from '@/components/PickerField';
import { SelectField } from '@/components/SelectField';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { ChoiceField } from '@/components/ChoiceField';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { useApiForm } from '@/lib/useApiForm';

type Props = {
  locale: Locale;
  childId: string;
  parents: ParentSummary[];
  /** Edit this visit; omit to log a new one. */
  visit?: VisitDTO;
  onDone: () => void;
};

/** US-09: the child logs (or, on the same day, edits) a visit. */
export function VisitForm({ locale, childId, parents, visit, onDone }: Props) {
  const t = dictionaries[locale];
  const v = t.visits;
  const router = useRouter();
  const { pending, formError, fieldErrors, submit } = useApiForm<VisitDTO>(locale);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {
      parentId: form.get('parentId') || '',
      mode: form.get('mode') || 'in_person',
      date: form.get('date'),
      startTime: form.get('startTime'),
      endTime: form.get('endTime') || '',
      location: form.get('location') || '',
    };
    const base = `/api/children/${childId}/visits`;
    const result = visit ? await submit(`${base}/${visit.id}`, body, 'PUT') : await submit(base, body);
    if (result.ok) {
      onDone();
      router.push(`/child/visits/${result.data.id}`);
      router.refresh();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {formError && <FormAlert>{formError}</FormAlert>}
      <ChoiceField
        label={v.modeLabel}
        name="mode"
        required
        defaultValue={visit?.mode ?? 'in_person'}
        options={[
          { value: 'in_person', label: v.inPerson },
          { value: 'video', label: v.video },
        ]}
        error={fieldErrors.mode}
      />
      <div className="field-row visit-date-parent-row">
        <SelectField
          label={v.withWhom}
          name="parentId"
          required
          placeholder={v.withWhom}
          defaultValue={visit?.parent.id ?? (parents.length === 1 ? parents[0].id : '')}
          options={parents.map((parent) => ({ value: parent.id, label: `${parent.name} — ${t.fields[parent.role]}` }))}
          error={fieldErrors.parentId}
        />
        <PickerField
          locale={locale}
          label={v.date}
          name="date"
          type="date"
          required
          defaultValue={visit?.date ?? todayIn()}
          error={fieldErrors.date}
        />
      </div>
      <div className="field-row visit-time-row">
        <PickerField locale={locale} label={v.from} name="startTime" type="time" required defaultValue={visit?.startTime} error={fieldErrors.startTime} />
        <PickerField locale={locale} label={v.to} name="endTime" type="time" defaultValue={visit?.endTime} error={fieldErrors.endTime} />
      </div>
      <Field
        label={v.locationLabel}
        name="location"
        placeholder={v.locationPlaceholder}
        maxLength={LOCATION_MAX_LENGTH}
        defaultValue={visit?.location ?? ''}
        error={fieldErrors.location}
      />
      <SubmitButton className="btn btn-primary btn-block" loading={pending}>
        {visit ? v.save : v.addVisit}
      </SubmitButton>
    </form>
  );
}
