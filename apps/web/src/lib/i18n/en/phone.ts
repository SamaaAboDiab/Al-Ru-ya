import type { Dictionary } from '../types';

export const phone: Dictionary['phone'] = {
  title: 'Sign in with your phone',
  subtitle: "We'll text a code to your number. No account yet? We'll help you make one.",
  label: 'Mobile number',
  send: 'Send the code',
  codeSent: 'We sent a 6-digit code to',
  codeLabel: 'Code',
  verify: 'Confirm',
  resendIn: (seconds) => `You can ask for a new code in ${seconds} seconds`,
  resend: 'Send a new code',
  changeNumber: 'Change number',
  settingsTitle: 'Mobile number',
  settingsHint: 'Add your number to sign in with a code, without a password.',
  add: 'Add a number',
  change: 'Change number',
  remove: 'Remove number',
  cancel: 'Cancel',
  yourNumber: 'Your number',
};
