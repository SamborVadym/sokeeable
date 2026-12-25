import type { BankItem } from '../types/phrasal';

let bank: Promise<readonly BankItem[]> | null = null;

/**
 * The bundled bank, only for playing without the database (no Supabase, or no round from it): a separate chunk, loaded
 * the first time it is needed. The database has the same sentences (`phrasal_items`).
 */
export const loadItems = (): Promise<readonly BankItem[]> => {
  bank ??= import('./items.json').then((items) => items.default as BankItem[]);
  return bank;
};
