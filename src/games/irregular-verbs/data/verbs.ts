import type { BankVerb } from '../types/verbs';

let bank: Promise<readonly BankVerb[]> | null = null;

/**
 * The bundled bank, only for playing without the database (no Supabase, or no round from it): a separate chunk, loaded
 * the first time it is needed. The database has the same verbs (`irregular_verbs`).
 */
export const loadVerbs = (): Promise<readonly BankVerb[]> => {
  bank ??= import('./verbs.json').then((verbs) => verbs.default as BankVerb[]);
  return bank;
};
