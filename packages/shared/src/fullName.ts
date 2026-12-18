import { toLatinDigits } from './phone';

export const FULL_NAME_MIN_PARTS = 4;
export const FULL_NAME_MIN_PART_LENGTH = 3;
export const FULL_NAME_MAX_LENGTH = 80;

export type FullNameFailure =
  | 'NAME_REQUIRED'
  | 'NAME_TOO_LONG'
  | 'NAME_HAS_DIGITS'
  | 'NAME_INVALID_CHARS'
  | 'NAME_NOT_FOUR_PARTS'
  | 'NAME_PART_TOO_SHORT';

// Arabic letters, plus Latin letters. Diacritics and the tatweel are ignored when counting.
const MARKS = /[\u064B-\u065F\u0670\u0640]/g;
const LETTERS = /^[\u0621-\u064A\u0671a-zA-Z]+$/;

export function normalizeFullName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

/** A four-part name: letters only, at least four parts, each at least three letters. */
export function checkFullName(value: string): FullNameFailure | null {
  const name = normalizeFullName(value);
  if (!name) return 'NAME_REQUIRED';
  if (name.length > FULL_NAME_MAX_LENGTH) return 'NAME_TOO_LONG';
  if (/\d/.test(toLatinDigits(name))) return 'NAME_HAS_DIGITS';

  const parts = name.split(' ').map((part) => part.replace(MARKS, ''));
  if (parts.some((part) => !LETTERS.test(part))) return 'NAME_INVALID_CHARS';
  if (parts.length < FULL_NAME_MIN_PARTS) return 'NAME_NOT_FOUR_PARTS';
  if (parts.some((part) => part.length < FULL_NAME_MIN_PART_LENGTH)) return 'NAME_PART_TOO_SHORT';
  return null;
}
