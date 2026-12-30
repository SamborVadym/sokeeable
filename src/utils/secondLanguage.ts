import type { SecondLanguage } from '../types/secondLanguage';

/** The second languages a game offers, in the order its start screen shows them. */
export const SECOND_LANGUAGES: readonly SecondLanguage[] = ['uk', 'es'];

export const isSecondLanguage = (value: unknown): value is SecondLanguage => value === 'uk' || value === 'es';
