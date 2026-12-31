import type { Bank } from '../types/verbs';

let bank: Promise<Bank> | null = null;

/**
 * The bundled bank, only for playing without the database (no Supabase, or no round from it): a separate chunk, loaded
 * the first time it is needed. The database has the same puzzles (`verb_puzzles`) and reasons (`verb_uses`).
 */
export const loadBank = (): Promise<Bank> => {
  bank ??= import('./puzzles.json').then((data) => data.default as Bank);
  return bank;
};
