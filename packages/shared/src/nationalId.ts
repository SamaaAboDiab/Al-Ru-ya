import { BORN_ABROAD_CODE, GOVERNORATES } from './governorates';
import { toLatinDigits } from './phone';

/** Why a national ID was refused. Each reason has its own message in the web app. */
export type NationalIdFailure =
  | 'NATIONAL_ID_INVALID' // not 14 digits
  | 'NATIONAL_ID_CENTURY_INVALID'
  | 'NATIONAL_ID_DATE_INVALID'
  | 'NATIONAL_ID_GOVERNORATE_INVALID'
  | 'NATIONAL_ID_CHECK_INVALID';

export interface NationalIdInfo {
  /** The 14 digits, in Latin numerals. */
  nationalId: string;
  /** YYYY-MM-DD */
  birthDate: string;
  gender: 'male' | 'female';
  /** Digits 8-9, e.g. "21" (Giza). */
  governorateCode: string;
  bornAbroad: boolean;
}

export type NationalIdResult = { ok: true; info: NationalIdInfo } | { ok: false; reason: NationalIdFailure };

/** Digits only, in Latin numerals: what is typed with spaces or Arabic digits becomes 14 plain digits. */
export function normalizeNationalId(value: string) {
  return toLatinDigits(value).replace(/[\s\-]/g, '');
}

const CHECK_WEIGHTS = [2, 7, 6, 5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/** The 14th digit, worked out from the first 13: (11 - (weighted sum mod 11)) mod 10. */
export function computeCheckDigit(first13: string): number {
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(first13[i]) * CHECK_WEIGHTS[i];
  return (11 - (sum % 11)) % 10;
}

/** Whether digit 14 matches the other thirteen. `digits` is 14 plain digits. */
export function isCheckDigitValid(digits: string): boolean {
  return Number(digits[13]) === computeCheckDigit(digits);
}

/**
 * Reads an Egyptian national ID: C YYMMDD GG SSSG K
 *  C      century (2 = 1900s, 3 = 2000s)
 *  YYMMDD birth date, must be a real date that is not in the future
 *  GG     governorate of birth (88 = outside Egypt)
 *  SSSG   serial; its last digit is odd for males and even for females
 *  K      check digit
 */
export function parseNationalId(value: string, now: Date = new Date()): NationalIdResult {
  const digits = normalizeNationalId(value);
  if (!/^\d{14}$/.test(digits)) return { ok: false, reason: 'NATIONAL_ID_INVALID' };

  const century = digits[0] === '2' ? 1900 : digits[0] === '3' ? 2000 : null;
  if (century === null) return { ok: false, reason: 'NATIONAL_ID_CENTURY_INVALID' };

  const year = century + Number(digits.slice(1, 3));
  const month = Number(digits.slice(3, 5));
  const day = Number(digits.slice(5, 7));
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!real || date.getTime() > now.getTime()) return { ok: false, reason: 'NATIONAL_ID_DATE_INVALID' };

  const governorateCode = digits.slice(7, 9);
  if (!(governorateCode in GOVERNORATES)) return { ok: false, reason: 'NATIONAL_ID_GOVERNORATE_INVALID' };

  if (!isCheckDigitValid(digits)) return { ok: false, reason: 'NATIONAL_ID_CHECK_INVALID' };

  return {
    ok: true,
    info: {
      nationalId: digits,
      birthDate: `${String(year).padStart(4, '0')}-${digits.slice(3, 5)}-${digits.slice(5, 7)}`,
      gender: Number(digits[12]) % 2 === 1 ? 'male' : 'female',
      governorateCode,
      bornAbroad: governorateCode === BORN_ABROAD_CODE,
    },
  };
}

/** 2990101010101 style display with the middle hidden: 2990•••••••••4 */
export function maskNationalId(nationalId: string) {
  return nationalId.length === 14 ? `${nationalId.slice(0, 4)}${'•'.repeat(9)}${nationalId.slice(-1)}` : '';
}
