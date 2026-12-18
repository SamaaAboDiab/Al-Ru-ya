'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { Locale } from '@ruya/shared';
import { Field } from '@/components/Field';
import { FormAlert } from '@/components/FormAlert';
import { SubmitButton } from '@/components/SubmitButton';
import { dictionaries } from '@/lib/i18n';
import { useApiForm } from '@/lib/useApiForm';

export function NationalIdSetting({ locale, hasNationalId = false }: { locale: Locale; hasNationalId?: boolean }) {
  const t = dictionaries[locale];
  const a = t.account;
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const { pending, formError, fieldErrors, submit } = useApiForm<{ hasNationalId: boolean }>(locale);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const form = new FormData(event.currentTarget);
    const result = await submit('/api/auth/me/national-id', { nationalId: form.get('nationalId') }, 'PUT');
    if (result.ok) {
      setEditing(false);
      router.refresh();
    }
  }

  async function remove() {
    const result = await submit('/api/auth/me/national-id', undefined, 'DELETE');
    if (result.ok) router.refresh();
  }

  return (
    <section className="card stack">
      <h2 className="section-title">{a.nationalIdTitle}</h2>
      <p className="muted">{a.nationalIdHint}</p>
      {editing ? (
        <form className="form" onSubmit={save} noValidate>
          <Field
            label={a.nationalIdTitle}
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
            error={fieldErrors.nationalId}
          />
          <div className="photo-setting-actions">
            <SubmitButton className="btn btn-primary btn-sm" loading={pending}>
              {pending ? a.nationalIdSaving : a.nationalIdSave}
            </SubmitButton>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)} disabled={pending}>
              {a.cancel}
            </button>
          </div>
        </form>
      ) : (
        <div className="phone-setting">
          <p className="phone-setting-text">{hasNationalId ? a.nationalIdSaved : a.nationalIdMissing}</p>
          <div className="photo-setting-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
              {hasNationalId ? a.nationalIdChange : a.nationalIdAdd}
            </button>
            {hasNationalId && (
              <button type="button" className="btn btn-sm photo-setting-remove" onClick={remove} disabled={pending}>
                {pending ? a.nationalIdSaving : a.nationalIdRemove}
              </button>
            )}
          </div>
        </div>
      )}
      {formError && <FormAlert>{formError}</FormAlert>}
    </section>
  );
}
