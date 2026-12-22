import type { HiddenWord, WordBank } from '../types/guess';

let bank: Promise<WordBank> | null = null;

/**
 * The bundled words, only for playing without the database (no Supabase, or no round from it): separate chunks, loaded
 * the first time they are needed. The database has the same words (`guess_words`, `guess_allowed`).
 */
export const loadWords = (): Promise<WordBank> => {
  bank ??= Promise.all([import('./answers.json'), import('./guesses.json')]).then(([answers, guesses]) => {
    const hidden = answers.default as HiddenWord[];
    return { answers: hidden, allowed: new Set<string>([...guesses.default, ...hidden.map(({ word }) => word)]) };
  });
  return bank;
};
