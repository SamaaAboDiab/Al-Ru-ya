'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, type FormEvent } from 'react';
import { toLatinDigits, type Locale, type UserDTO } from '@ruya/shared';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { homeFor } from '@/lib/routes';
import { useApiForm } from '@/lib/useApiForm';

type Props = { locale: Locale; next?: string; email?: string; adminOnly?: boolean };

export function LoginForm({ locale, next, email, adminOnly = false }: Props) {
  const t = dictionaries[locale];
  const router = useRouter();
  const { pending, formError, fieldErrors, submit } = useApiForm<UserDTO>(locale);
  const form = useRef<HTMLFormElement>(null);

  /** Carries a typed email to password recovery, but never treats a national ID as an email. */
  function forgotHref() {
    const typed = form.current?.querySelector<HTMLInputElement>('[name="identifier"]')?.value.trim();
    const typedEmail = typed?.includes('@') ? typed : email;
    return typedEmail ? `/forgot-password?email=${encodeURIComponent(typedEmail)}` : '/forgot-password';
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const identifier = String(form.get('identifier') ?? '').trim();
    const isNationalId = /^[\d٠-٩۰-۹\s-]+$/.test(identifier);
    const nationalId = toLatinDigits(identifier).replace(/[\s-]/g, '');
    const result = await submit(adminOnly ? '/api/auth/admin-login' : '/api/auth/login', {
      ...(isNationalId ? { nationalId } : { email: identifier }),
      password: form.get('password'),
    });
    if (result.ok) {
      router.replace(adminOnly ? '/admin' : next ?? homeFor(result.data.role));
      router.refresh();
    }
  }

  return (
    <form ref={form} className="form" onSubmit={onSubmit} noValidate>
      {formError && <FormAlert>{formError}</FormAlert>}
      <Field
        label={t.login.identifierLabel}
        name="identifier"
        type="text"
        autoComplete="username"
        placeholder={t.login.identifierPlaceholder}
        dir="ltr"
        required
        defaultValue={email}
        hint={t.login.identifierHint}
        error={fieldErrors.identifier ?? fieldErrors.email ?? fieldErrors.nationalId}
      />
      <Field
        label={t.fields.password}
        name="password"
        type="password"
        autoComplete="current-password"
        dir="ltr"
        required
        toggleLabels={{ show: t.fields.showPassword, hide: t.fields.hidePassword }}
        error={fieldErrors.password}
      />
      <Link
        href="/forgot-password"
        className="auth-forgot"
        onClick={(e) => {
          e.preventDefault();
          router.push(forgotHref());
        }}
      >
        {t.login.forgot}
      </Link>
      <SubmitButton className="btn btn-primary btn-lg btn-block" loading={pending}>
        {adminOnly ? t.admin.loginSubmit : t.login.submit}
      </SubmitButton>
    </form>
  );
}
