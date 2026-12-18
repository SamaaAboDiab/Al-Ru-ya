'use client';

import { useState } from 'react';
import {
  ageInYears,
  governorateName,
  normalizeNationalId,
  parseNationalId,
  type Locale,
  type NationalIdInfo,
} from '@ruya/shared';
import { Field } from '@/components/Field';
import { dictionaries, formatDate } from '@/lib/i18n';

type Props = {
  locale: Locale;
  /** Shown instead of the default label, e.g. for a child. */
  label?: string;
  hint?: string;
  name?: string;
  error?: string;
  autoFocus?: boolean;
  /** Called with what the ID says once it is complete and valid, or null. */
  onInfo?: (info: NationalIdInfo | null) => void;
};

/**
 * The national ID box. Once 14 digits read as a real ID, it shows what we learned from it
 * (gender, age, birth date, governorate), so none of that is asked again.
 */
export function NationalIdField({ locale, label, hint, name = 'nationalId', error, autoFocus, onInfo }: Props) {
  const t = dictionaries[locale];
  const [info, setInfo] = useState<NationalIdInfo | null>(null);

  function onChange(raw: string) {
    const digits = normalizeNationalId(raw);
    const parsed = digits.length === 14 ? parseNationalId(digits) : null;
    const next = parsed?.ok ? parsed.info : null;
    setInfo(next);
    onInfo?.(next);
  }

  const summary = info
    ? [
        info.gender === 'male' ? t.identity.male : t.identity.female,
        t.parent.age(ageInYears(info.birthDate)),
        formatDate(info.birthDate, locale),
        t.identity.bornIn(governorateName(info.governorateCode, locale) ?? info.governorateCode),
      ].join(' · ')
    : undefined;

  return (
    <Field
      label={label ?? t.identity.nationalId}
      name={name}
      inputMode="numeric"
      autoComplete="off"
      placeholder="••••••••••••••"
      maxLength={20}
      dir="ltr"
      required
      autoFocus={autoFocus}
      hint={summary ?? hint ?? t.identity.nationalIdHint}
      error={error}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  );
}
