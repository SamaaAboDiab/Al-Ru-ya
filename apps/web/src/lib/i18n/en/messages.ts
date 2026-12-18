import type { Dictionary } from '../types';

export const messages: Dictionary['messages'] = {
  open: 'Messages',
  myTitle: 'Messages',
  mySubtitle: 'A private conversation with each parent.',
  parentTitle: (child) => `Messages with ${child}`,
  privateWith: (name) => `Only you and ${name} can see this conversation.`,
  privateParent: "Only you and the child can see this conversation. The other parent can't.",
  placeholder: 'Write a message…',
  send: 'Send',
  empty: 'No messages here yet.',
  noMessages: 'No messages yet',
  you: 'You: ',
  unread: (n) => `${n} new`,
  encourage: 'Quick encouragement',
  presets: [
    { id: 'great', text: 'Great job' },
    { id: 'proud', text: 'Well done' },
    { id: 'love', text: 'All my love' },
    { id: 'luck', text: 'Have a great day' },
  ],
  seen: 'Seen',
  sent: 'Sent',
  loadOlder: 'Older messages',
  noAccount: "The child doesn't have a login yet. Your messages will appear once it's created.",
  sendHint: 'Enter to send, Shift + Enter for a new line',
};
