'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { formatEgyptMobile, normalizeEgyptMobile, type Locale, type UserDTO } from '@ruya/shared';
import { roleOptions } from '@/components/auth/roleOptions';
import { ChoiceField } from '@/components/ChoiceField';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { useApiForm } from '@/lib/useApiForm';

type Props = { locale: Locale; next?: string; email?: string };

export function RegisterForm({ locale, next, email }: Props) {
  const t = dictionaries[locale];
  const router = useRouter();
  const { pending, formError, fieldErrors, submit } = useApiForm<UserDTO>(locale);
  const phoneRequest = useApiForm<void>(locale);
  const [phoneValue, setPhoneValue] = useState('');
  const [phoneSent, setPhoneSent] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.reportValidity()) return;
    const form = new FormData(e.currentTarget);
    if (phoneValue.trim() && !phoneSent) {
      const sent = await phoneRequest.submit('/api/auth/phone/send', { phone: phoneValue, locale });
      if (sent.ok) setPhoneSent(true);
      return;
    }
    const result = await submit('/api/auth/register', {
      name: form.get('name'),
      email: form.get('email'),
      password: form.get('password'),
      nationalId: form.get('nationalId'),
      role: form.get('role') ?? undefined,
      locale,
      ...(phoneSent
        ? { phone: normalizeEgyptMobile(phoneValue), phoneCode: form.get('phoneCode') }
        : {}),
    });
    if (result.ok) {
      router.replace(next ?? homeFor(result.data.role));
      router.refresh();
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {formError && <FormAlert>{formError}</FormAlert>}
      <ChoiceField label={t.fields.role} name="role" required options={roleOptions(t)} error={fieldErrors.role} />
      <Field
        label={t.fields.name}
        name="name"
        autoComplete="name"
        placeholder={t.fields.namePlaceholder}
        required
        error={fieldErrors.name}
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
        defaultValue={email}
        error={fieldErrors.email}
      />
      <Field
        label={t.register.nationalId}
        name="nationalId"
        type="text"
        inputMode="numeric"
        lang="en"
        autoComplete="off"
        dir="ltr"
        minLength={14}
        maxLength={14}
        pattern="[0-9٠-٩۰-۹]{14}"
        required
        placeholder="12345678901234"
        title={t.fieldErrors.NATIONAL_ID_INVALID}
        hint={t.register.nationalIdHint}
        error={fieldErrors.nationalId}
      />
      {phoneRequest.formError && !phoneRequest.fieldErrors.phone && <FormAlert>{phoneRequest.formError}</FormAlert>}
      <Field
        label={t.register.phoneOptional}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="0109123****"
        dir="ltr"
        value={phoneValue}
        onChange={(event) => setPhoneValue(event.currentTarget.value)}
        readOnly={phoneSent}
        hint={t.register.phoneHint}
        error={phoneRequest.fieldErrors.phone}
      />
      {phoneSent && (
        <>
          <p className="phone-sent">
            {t.phone.codeSent}{' '}
            <bdi dir="ltr" className="phone-number">
              {formatEgyptMobile(normalizeEgyptMobile(phoneValue) ?? phoneValue)}
            </bdi>
          </p>
          <Field
            label={t.phone.codeLabel}
            name="phoneCode"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            maxLength={7}
            dir="ltr"
            required
            className="code-input"
            error={fieldErrors.phoneCode}
          />
          <button type="button" className="link-btn" onClick={() => setPhoneSent(false)}>
            {t.phone.changeNumber}
          </button>
        </>
      )}
      <Field
        label={t.fields.password}
        name="password"
        type="password"
        autoComplete="new-password"
        dir="ltr"
        minLength={8}
        required
        hint={t.fields.passwordHint}
        toggleLabels={{ show: t.fields.showPassword, hide: t.fields.hidePassword }}
        error={fieldErrors.password}
      />
      <SubmitButton className="btn btn-primary btn-lg btn-block" loading={pending || phoneRequest.pending}>
        {phoneValue.trim() && !phoneSent ? t.phone.send : t.register.submit}
      </SubmitButton>
    </form>
  );
}
