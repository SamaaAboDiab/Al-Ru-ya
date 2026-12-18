import type { Locale } from '@ruya/shared';
import { ar } from './ar';
import { en } from './en';
import type { Dictionary } from './types';

export * from './format';
export type { Dictionary } from './types';

export const dictionaries: Record<Locale, Dictionary> = { ar, en };
