import type { BankPuzzle } from '../types/groups';

let bank: Promise<readonly BankPuzzle[]> | null = null;

/**
 * The bundled bank, only for playing without the database (no Supabase, or no round from it): a separate chunk, loaded
 * the first time it is needed. The database has the same puzzles (`group_puzzles`).
 */
export const loadPuzzles = (): Promise<readonly BankPuzzle[]> => {
  bank ??= import('./puzzles.json').then((puzzles) => puzzles.default as BankPuzzle[]);
  return bank;
};
