import type { Dictionary } from '../types';

export const identity: Dictionary['identity'] = {
  fullName: 'Full name (four parts)',
  fullNameChild: "Child's full name (four parts)",
  fullNameHint: 'At least four names, each three letters or more, e.g. Ahmed Mohamed Ali Hassan. Write "Abdelrahman" as one word.',
  nationalId: 'National ID',
  nationalIdChild: "Child's national ID",
  nationalIdHint: '14 digits. We read the birth date, gender and governorate from it.',
  nationalIdChildHint: '14 digits, as on the birth certificate or ID card. We read the birth date and gender from it.',
  male: 'Male',
  female: 'Female',
  bornIn: (governorate) => `Born in: ${governorate}`,
  primaryPhone: 'Main phone number',
  secondaryPhone: 'Extra phone number (optional)',
  phoneHint: 'An Egyptian mobile, e.g. 01001234567.',
  residenceToggle: 'I live in a different governorate than the one on my ID card',
  residenceAbroad: 'Your ID says you were born outside Egypt, so enter the governorate you live in and your address.',
  residenceGovernorate: 'Governorate you live in',
  residenceAddress: 'Full address',
  residenceAddressPlaceholder: 'Street, building number, area',
};
