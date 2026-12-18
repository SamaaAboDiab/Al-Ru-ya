'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { formatEgyptMobile, type Locale, type NationalIdInfo, type SignupDraftDTO, type UserDTO } from '@ruya/shared';
import { NationalIdField } from '@/components/auth/NationalIdField';
import { ResidenceFields, readResidence } from '@/components/auth/ResidenceFields';
import { roleOptions } from '@/components/auth/roleOptions';
import { ChoiceField } from '@/components/ChoiceField';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { useApiForm } from '@/lib/useApiForm';

type Props = { locale: Locale; draft: SignupDraftDTO; next?: string };

export function CompleteForm({ locale, draft, next }: Props) {
  const t = dictionaries[locale];
  const router = useRouter();
  const { pending, formError, fieldErrors, submit } = useApiForm<UserDTO>(locale);
  const [idInfo, setIdInfo] = useState<NationalIdInfo | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.reportValidity()) return;
    const form = new FormData(e.currentTarget);
    const result = await submit('/api/auth/signup', {
      name: form.get('name'),
      role: form.get('role') ?? undefined,
      // A proven email can't be changed, so it isn't sent at all.
      ...(draft.emailVerified ? {} : { email: form.get('email') }),
      nationalId: form.get('nationalId'),
      primaryPhone: form.get('primaryPhone'),
      ...(String(form.get('secondaryPhone') ?? '').trim() ? { secondaryPhone: form.get('secondaryPhone') } : {}),
      ...readResidence(form),
      locale,
    });
    if (result.ok) {
      router.replace(next ?? homeFor(result.data.role));
      router.refresh();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {formError && <FormAlert>{formError}</FormAlert>}
      {draft.phone && (
        <p className="phone-sent">
          {t.phone.yourNumber}:{' '}
          <bdi dir="ltr" className="phone-number">
            {formatEgyptMobile(draft.phone)}
          </bdi>
        </p>
      )}
      <ChoiceField label={t.fields.role} name="role" required options={roleOptions(t)} error={fieldErrors.role} />
      <Field
        label={t.identity.fullName}
        name="name"
        autoComplete="name"
        placeholder={t.fields.namePlaceholder}
        hint={t.identity.fullNameHint}
        required
        defaultValue={draft.name}
        error={fieldErrors.name}
      />
      <NationalIdField locale={locale} error={fieldErrors.nationalId} onInfo={setIdInfo} />
      <ResidenceFields
        locale={locale}
        bornAbroad={Boolean(idInfo?.bornAbroad)}
        errors={{
          governorate: fieldErrors['residence.governorate'],
          address: fieldErrors['residence.address'],
          whole: fieldErrors.residence,
        }}
      />
      <Field
        label={t.fields.email}
        name="email"
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder="name@example.com"
        dir="ltr"
        required
        readOnly={draft.emailVerified}
        defaultValue={draft.email}
        hint={draft.emailVerified ? t.signin.emailVerified : undefined}
        error={fieldErrors.email}
      />
      <Field
        label={t.identity.primaryPhone}
        name="primaryPhone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="0109123****"
        dir="ltr"
        required
        defaultValue={draft.phone ? formatEgyptMobile(draft.phone) : undefined}
        hint={t.identity.phoneHint}
        error={fieldErrors.primaryPhone}
      />
      <Field
        label={t.identity.secondaryPhone}
        name="secondaryPhone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="0122345****"
        dir="ltr"
        error={fieldErrors.secondaryPhone}
      />
      <SubmitButton className="btn btn-primary btn-lg btn-block" loading={pending}>
        {t.signin.completeSubmit}
      </SubmitButton>
    </form>
  );
}
