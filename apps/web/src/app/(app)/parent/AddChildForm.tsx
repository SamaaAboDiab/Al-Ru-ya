'use client';

import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import type { ChildDTO, Locale } from '@ruya/shared';
import { NationalIdField } from '@/components/auth/NationalIdField';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { useApiForm } from '@/lib/useApiForm';

export function AddChildForm({ locale, onDone }: { locale: Locale; onDone: () => void }) {
  const t = dictionaries[locale];
  const router = useRouter();
  const { pending, formError, fieldErrors, submit } = useApiForm<ChildDTO>(locale);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    // Birth date, gender and governorate are read from the national ID on the server.
    const result = await submit('/api/children', {
      name: form.get('name'),
      nationalId: form.get('nationalId'),
    });
    if (result.ok) {
      onDone();
      router.refresh();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {formError && <FormAlert>{formError}</FormAlert>}
      <Field
        label={t.identity.fullNameChild}
        name="name"
        placeholder={t.fields.namePlaceholder}
        hint={t.identity.fullNameHint}
        required
        autoFocus
        error={fieldErrors.name}
      />
      <NationalIdField
        locale={locale}
        label={t.identity.nationalIdChild}
        hint={t.identity.nationalIdChildHint}
        error={fieldErrors.nationalId}
      />
      <SubmitButton className="btn btn-primary btn-block" loading={pending}>
        {t.parent.addChild}
      </SubmitButton>
    </form>
  );
}
