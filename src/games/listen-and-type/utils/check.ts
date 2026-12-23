import type { ListenKind, Mark } from '../types/listen';

/**
 * What a typed answer is compared by: lower case, curly apostrophes made straight, everything but letters, digits and
 * apostrophes turned into spaces, apostrophes at the edges of a word dropped, single spaces. Capital letters and
 * punctuation don't matter; spelling and apostrophes do. The same as `listen_normalize` in the database.
 */
export const normalize = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[‘’ʼ`´]/g, "'")
    .replace(/[^a-z0-9']+/g, ' ')
    .split(' ')
    .map((word) => word.replace(/^'+|'+$/g, ''))
    .filter((word) => word !== '')
    .join(' ');

/** Whether an answer is right: the same as the text, or one of its other spellings, once normalized. */
export const isRight = (typed: string, text: string, accept: readonly string[] = []): boolean => {
  const answer = normalize(typed);
  return answer !== '' && [text, ...accept].some((option) => normalize(option) === answer);
};

/** League points for a round: each item right without a clue, 1 for a word and 2 for a sentence. As `listen_points`. */
export const pointsFor = (kind: ListenKind, marks: readonly Mark[]): number => marks.filter((mark) => mark === 'r').length * (kind === 'sentence' ? 2 : 1);

/** A word of the text as it is shown (with its punctuation), and whether the player typed it. */
export type CheckedWord = { word: string; ok: boolean };

/**
 * The text's words, each marked as typed or not: the longest run of words the answer has in the same order (so one
 * missing or extra word doesn't mark the rest wrong). Only for showing where a wrong answer went wrong.
 */
export const checkWords = (text: string, typed: string): CheckedWord[] => {
  const shown = text.split(/\s+/).filter((word) => word !== '');
  const wanted = shown.map(normalize);
  const got = normalize(typed)
    .split(' ')
    .filter((word) => word !== '');
  // lengths[i][j]: the longest common run of wanted[i..] and got[j..].
  const lengths = Array.from({ length: wanted.length + 1 }, () => Array<number>(got.length + 1).fill(0));
  for (let i = wanted.length - 1; i >= 0; i -= 1) {
    for (let j = got.length - 1; j >= 0; j -= 1) {
      const row = lengths[i] as number[];
      const below = lengths[i + 1] as number[];
      row[j] = wanted[i] === got[j] ? (below[j + 1] as number) + 1 : Math.max(below[j] as number, row[j + 1] as number);
    }
  }
  const ok = new Array<boolean>(wanted.length).fill(false);
  let i = 0;
  let j = 0;
  while (i < wanted.length && j < got.length) {
    if (wanted[i] === got[j]) {
      ok[i] = true;
      i += 1;
      j += 1;
    } else if (((lengths[i + 1] as number[])[j] as number) >= ((lengths[i] as number[])[j + 1] as number)) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return shown.map((word, index) => ({ word, ok: ok[index] ?? false }));
};

/** The clue for an item: every word's first letter, the rest of its letters as dots ("I l··· g····."). */
export const cluePattern = (text: string): string =>
  text.replace(/[A-Za-z]+(?:'[A-Za-z]+)*/g, (word) => `${word[0] ?? ''}${word.slice(1).replace(/[A-Za-z]/g, '·')}`);

/** The same clue for screen readers: each word's first letter and how many letters it has. */
export const clueWords = (text: string): { letter: string; length: number }[] =>
  [...text.matchAll(/[A-Za-z]+(?:'[A-Za-z]+)*/g)].map(([word]) => ({ letter: word[0] ?? '', length: word.replace(/'/g, '').length }));
