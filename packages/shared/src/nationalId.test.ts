import { describe, expect, it } from 'vitest';
import { computeCheckDigit, maskNationalId, parseNationalId } from './nationalId';
import { checkFullName } from './fullName';

const NOW = new Date('2026-06-01T00:00:00Z');

describe('parseNationalId', () => {
  it('reads birth date, gender and governorate', () => {
    const r = parseNationalId('29001012105431', NOW); // 1990-01-01, Giza, serial 054, digit 13 = 3 (odd)
    expect(r).toEqual({
      ok: true,
      info: { nationalId: '29001012105431', birthDate: '1990-01-01', gender: 'male', governorateCode: '21', bornAbroad: false },
    });
  });

  it('treats an even 13th digit as female and century 3 as 2000s', () => {
    const r = parseNationalId('30501012100021', NOW);
    expect(r.ok && r.info).toMatchObject({ birthDate: '2005-01-01', gender: 'female' });
  });

  it('accepts Arabic digits and spaces', () => {
    const r = parseNationalId('٢٩٠٠١٠١ ٢١٠٥٤٣١', NOW);
    expect(r.ok).toBe(true);
  });

  it('flags code 88 as born abroad', () => {
    const r = parseNationalId('29001018800018', NOW);
    expect(r.ok && r.info.bornAbroad).toBe(true);
  });

  it('checks digit 14 against the other thirteen', () => {
    expect(computeCheckDigit('2900101210543')).toBe(1);
    expect(parseNationalId('29001012105432', NOW)).toEqual({ ok: false, reason: 'NATIONAL_ID_CHECK_INVALID' });
  });

  it('accepts the older Helwan (05) and 6th of October (06) codes', () => {
    for (const code of ['05', '06']) {
      const first13 = `2900101${code}0543`.slice(0, 13).padEnd(13, '0');
      expect(parseNationalId(`${first13}${computeCheckDigit(first13)}`, NOW).ok).toBe(true);
    }
  });

  it.each([
    ['123', 'NATIONAL_ID_INVALID'],
    ['2900101210543a', 'NATIONAL_ID_INVALID'],
    ['19001012105431', 'NATIONAL_ID_CENTURY_INVALID'],
    ['29002302105431', 'NATIONAL_ID_DATE_INVALID'], // 30 Feb... month 02 day 30
    ['29013012105431', 'NATIONAL_ID_DATE_INVALID'], // month 13
    ['32701012105431', 'NATIONAL_ID_DATE_INVALID'], // 2027, in the future
    ['29001019905431', 'NATIONAL_ID_GOVERNORATE_INVALID'],
  ])('rejects %s', (value, reason) => {
    expect(parseNationalId(value, NOW)).toEqual({ ok: false, reason });
  });

  it('knows leap days', () => {
    expect(parseNationalId('29602291200019', NOW).ok).toBe(true); // 1996-02-29
    expect(parseNationalId('29702291200011', NOW).ok).toBe(false); // 1997-02-29
  });
});

describe('maskNationalId', () => {
  it('keeps the first four digits and the last', () => {
    expect(maskNationalId('29001012105431')).toBe('2900•••••••••1');
  });
});

describe('checkFullName', () => {
  it('accepts four parts of three or more letters', () => {
    expect(checkFullName('أحمد محمد علي حسن')).toBeNull();
    expect(checkFullName('Ahmed Mohamed Ali Hassan')).toBeNull();
    expect(checkFullName('  أحمد   محمد علي حسن  ')).toBeNull();
    expect(checkFullName('عبدالرحمن محمد علي حسن')).toBeNull();
  });

  it.each([
    ['', 'NAME_REQUIRED'],
    ['أحمد محمد علي', 'NAME_NOT_FOUR_PARTS'],
    ['أحمد محمد علي ح1سن', 'NAME_HAS_DIGITS'],
    ['أحمد محمد علي ٤', 'NAME_HAS_DIGITS'],
    ['أحمد محمد علي حس', 'NAME_PART_TOO_SHORT'],
    ['أحمد محمد علي حسن!', 'NAME_INVALID_CHARS'],
  ])('rejects %j', (value, reason) => {
    expect(checkFullName(value)).toBe(reason);
  });
});
