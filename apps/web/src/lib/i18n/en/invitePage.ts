import type { Dictionary } from '../types';

export const invitePage: Dictionary['invitePage'] = {
  title: (inviter, child) => `${inviter} invited you to follow ${child}`,
  body: "Once you accept, you'll see the child's schedule, daily log and visits from your account.",
  sentTo: 'Sent to',
  validUntil: 'Valid until',
  accept: 'Accept invitation',
  createAccount: 'Create an account with this email',
  signIn: 'I have an account, sign in',
  wrongAccount: (current, invited) =>
    `You're signed in as ${current}, but this invitation was sent to ${invited}. Sign out and sign in with the invited email.`,
  childAccount: "Invitations are for parents only, not children's accounts.",
  invalidTitle: "This link doesn't work",
  invalid: 'Make sure you copied the whole link, or ask for a new invitation.',
  expiredTitle: 'Invitation expired',
  expired: (inviter) => `Ask ${inviter} to send you a new one.`,
  usedTitle: 'Invitation already used',
  used: 'This invitation was already used or cancelled.',
};
