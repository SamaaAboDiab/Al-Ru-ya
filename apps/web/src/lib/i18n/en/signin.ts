import type { Dictionary } from '../types';

export const signin: Dictionary['signin'] = {
  or: 'or',
  withLink: 'Sign in with an email link',
  withGoogle: 'Continue with Google',
  googleFailed: "We couldn't sign you in with Google. Try again, or use another way.",
  withPhone: 'Sign in with your phone',
  linkTitle: 'Sign in without a password',
  linkSubtitle: "Enter your email and we'll send you a link that signs you in. No account yet? The link helps you make one.",
  linkSend: 'Send the sign-in link',
  linkSentTitle: 'Check your email',
  linkSentBody: (email) =>
    `We sent a link to ${email}. Open it to sign in on that device. It works once, for 15 minutes.`,
  usePassword: 'Sign in with email and password',
  continueTitle: 'Welcome',
  continueBody: "Tap continue to sign in to Al-Ru'ya.",
  continue: 'Continue',
  askAgain: 'Ask for a new link',
  completeTitle: 'One last step',
  completeSubtitle: "Tell us your name and who you are in the family, and we'll set up your account.",
  completeSubmit: 'Create account',
  emailVerified: 'This email is confirmed.',
  expiredTitle: 'This step has expired',
  expiredBody: 'Too much time passed before finishing your account. Start again.',
  startAgain: 'Start again',
};
