export type DayPart = 'morning' | 'afternoon' | 'evening';

export const child = {
  greeting: (name: string, part: DayPart = 'morning') =>
    `${part === 'morning' ? 'صباح الخير' : part === 'afternoon' ? 'يوم سعيد' : 'مساء الخير'} يا ${name} 👋`,
  intro: 'ده مكانك. هنا جدولك، ويومك، وزياراتك، وشات مع ماما وبابا.',
  tiles: [
    { title: 'جدولي', desc: 'دروسك وتمرينك ومواعيدك في الأسبوع.' },
    { title: 'يومي', desc: 'علّم على اللي عملته النهارده.' },
    { title: 'زياراتي', desc: 'شوف مواعيد زياراتك وأكّدها.' },
    { title: 'رسائلي', desc: 'شات خاص مع ماما وبابا، كل واحد لوحده.' },
  ],
};
