import type { Dictionary } from '../types';

export const child: Dictionary['child'] = {
  greeting: (name, part = 'morning') =>
    `${part === 'morning' ? 'Good morning' : part === 'afternoon' ? 'Hello' : 'Good evening'}, ${name} 👋`,
  intro: 'This is your space: your schedule, your day, your visits, and a chat with Mom and Dad.',
  tiles: [
    { title: 'My schedule', desc: 'Your lessons, training and weekly times.' },
    { title: 'My day', desc: 'Tick off what you did today.' },
    { title: 'My visits', desc: 'See your visit times and confirm them.' },
    { title: 'Messages', desc: 'A private chat with each parent, one by one.' },
  ],
};
