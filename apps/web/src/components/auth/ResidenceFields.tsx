'use client';

import { useState } from 'react';
import { GOVERNORATES, RESIDENCE_GOVERNORATE_CODES, type Locale } from '@ruya/shared';
import { ChoiceField } from '@/components/ChoiceField';
import { Field } from '@/components/Field';
import { dictionaries } from '@/lib/i18n';

type Props = {
  locale: Locale;
  /** The ID says born outside Egypt, so an address is required. */
  bornAbroad: boolean;
  errors: { governorate?: string; address?: string; whole?: string };
};

/**
 * Residence is asked only when it can differ from the ID card: always for someone born abroad,
 * and by choice for anyone who lives in another governorate than the one on their card.
 */
export function ResidenceFields({ locale, bornAbroad, errors }: Props) {
  const t = dictionaries[locale].identity;
  const [different, setDifferent] = useState(false);
  const show = bornAbroad || different || Boolean(errors.governorate || errors.address || errors.whole);

  return (
    <>
      {!bornAbroad && (
        <label className="check-row">
          <input type="checkbox" checked={different} onChange={(event) => setDifferent(event.currentTarget.checked)} />
          <span>{t.residenceToggle}</span>
        </label>
      )}
      {show && (
        <>
          {bornAbroad && <p className="field-hint">{t.residenceAbroad}</p>}
          <ChoiceField
            label={t.residenceGovernorate}
            name="residenceGovernorate"
            required
            variant="chips"
            options={RESIDENCE_GOVERNORATE_CODES.map((code) => ({ value: code, label: GOVERNORATES[code][locale] }))}
            error={errors.governorate ?? errors.whole}
          />
          <Field
            label={t.residenceAddress}
            name="residenceAddress"
            autoComplete="street-address"
            placeholder={t.residenceAddressPlaceholder}
            maxLength={200}
            required
            error={errors.address}
          />
        </>
      )}
    </>
  );
}

/** What the form sends for residence: nothing unless the person filled it in. */
export function readResidence(form: FormData) {
  const governorate = form.get('residenceGovernorate');
  const address = form.get('residenceAddress');
  return governorate || address ? { residence: { governorate, address } } : {};
}
