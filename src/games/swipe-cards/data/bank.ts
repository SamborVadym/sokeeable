import type { BankCard } from '../types/swipe';

let bank: Promise<readonly BankCard[]> | null = null;

/**
 * The bundled card bank (the database has the same cards, `swipe_cards`): a separate chunk, loaded the first time it
 * is needed. A round played on the server uses it only to show at once whether an answer was right (the server checks
 * every answer too); without the database the browser deals its deck from it.
 */
export const loadBank = (): Promise<readonly BankCard[]> => {
  bank ??= import('./cards.json').then(({ default: cards }) => cards as BankCard[]);
  return bank;
};
