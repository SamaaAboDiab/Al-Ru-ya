import type { Dictionary } from '../types';

export const child: Dictionary['child'] = {
  greeting: (name) => `Hi, ${name}`,
  intro: "This is your page. From here you'll build your schedule, log your day and visits, and message your parents.",
  tiles: [
    { title: 'My schedule', desc: 'Your lessons, training and weekly times.' },
    { title: 'My day', desc: 'Check off what you did today.' },
    { title: 'My visits', desc: 'Log visits and follow their confirmation.' },
    { title: 'Messages', desc: 'A private chat with each parent.' },
  ],
};
