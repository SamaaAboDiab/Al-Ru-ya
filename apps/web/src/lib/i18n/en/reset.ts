import type { Dictionary } from '../types';

export const reset: Dictionary['reset'] = {
  forgotTitle: 'Forgot your password?',
  forgotSubtitle: "Enter the email you sign in with, and we'll send you a link to choose a new password.",
  send: 'Send the link',
  sentTitle: 'Check your email',
  sentBody: (email) =>
    `If there is an account for ${email}, a link will arrive within a few minutes. It works once, for 30 minutes.`,
  sentHint: "Can't find it? Check your spam folder, or",
  resend: 'send it again',
  backToLogin: 'Back to sign in',
  newTitle: 'New password',
  newSubtitle: 'Choose a new password for your account, at least 8 characters.',
  newPassword: 'New password',
  confirm: 'Type it again',
  mismatch: "The passwords don't match.",
  save: 'Save password',
  doneTitle: 'Password changed',
  doneBody: 'Sign in now with your new password.',
  toLogin: 'Sign in',
  askAgain: 'Ask for a new link',
};
