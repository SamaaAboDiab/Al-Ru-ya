'use client';

import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import { CalendarDays, Clock3 } from 'lucide-react';
import { SCHEDULE_DAYS, type Locale, type ScheduleDay, type ScheduleItemDTO } from '@ruya/shared';
import { Field } from '@/components/Field';
import { PickerField } from '@/components/PickerField';
import { FormAlert } from '@/components/FormAlert';
import { ChoiceField } from '@/components/ChoiceField';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { useApiForm } from '@/lib/useApiForm';

type Props = {
  locale: Locale;
  childId: string;
  /** Edit this item; omit to add a new one. */
  item?: ScheduleItemDTO;
  defaultDay?: ScheduleDay;
  onDone: () => void;
};

/** US-06: add or edit one weekly activity. */
export function ScheduleItemForm({ locale, childId, item, defaultDay, onDone }: Props) {
  const t = dictionaries[locale];
  const s = t.schedule;
  const router = useRouter();
  const { pending, formError, fieldErrors, submit } = useApiForm<ScheduleItemDTO>(locale);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = {
      activity: form.get('activity'),
      day: form.get('day') || undefined,
      startTime: form.get('startTime'),
      endTime: form.get('endTime'),
      location: form.get('location') || undefined,
    };
    const base = `/api/children/${childId}/schedule`;
    const result = item ? await submit(`${base}/${item.id}`, body, 'PUT') : await submit(base, body);
    if (result.ok) {
      onDone();
      router.refresh();
    }
  }

  return (
    <form className="form schedule-form" onSubmit={onSubmit} noValidate>
      {formError && <FormAlert>{formError}</FormAlert>}
      <section className="schedule-form-section">
        <header className="schedule-form-heading">
          <CalendarDays size={19} aria-hidden />
          <div>
            <h3>{s.activitySection}</h3>
            <p>{s.activitySectionHint}</p>
          </div>
        </header>
        <Field
          label={s.activity}
          name="activity"
          placeholder={s.activityPlaceholder}
          maxLength={60}
          required
          autoFocus
          defaultValue={item?.activity}
          error={fieldErrors.activity}
        />
        <div className="schedule-form-days">
          <ChoiceField
            label={s.day}
            name="day"
            variant="chips"
            required
            defaultValue={item?.day ?? defaultDay}
            options={SCHEDULE_DAYS.map((d) => ({ value: d, label: t.days[d] }))}
            error={fieldErrors.day}
          />
        </div>
      </section>
      <section className="schedule-form-section">
        <header className="schedule-form-heading">
          <Clock3 size={19} aria-hidden />
          <div>
            <h3>{s.timeSection}</h3>
            <p>{s.timeSectionHint}</p>
          </div>
        </header>
        <div className="field-row schedule-form-time">
          <PickerField
            locale={locale}
            label={s.start}
            name="startTime"
            type="time"
            required
            defaultValue={item?.startTime}
            error={fieldErrors.startTime}
          />
          <PickerField
            locale={locale}
            label={s.end}
            name="endTime"
            type="time"
            required
            defaultValue={item?.endTime}
            error={fieldErrors.endTime}
          />
        </div>
        <Field
          label={s.location}
          name="location"
          placeholder={s.locationPlaceholder}
          maxLength={80}
          defaultValue={item?.location}
          error={fieldErrors.location}
        />
      </section>
      <SubmitButton className="btn btn-primary btn-block" loading={pending}>
        {item ? s.save : s.add}
      </SubmitButton>
    </form>
  );
}
