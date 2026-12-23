import type { Guess, Mark } from '../types/guess';

export const WORD_LENGTH = 5;
export const MAX_TRIES = 6;

/** A sign on every marked tile and key besides its colour (WCAG 1.4.1: red and green alone fail for colour-blind players). */
export const MARK_SIGN: Readonly<Record<Mark, string>> = { right: '✓', near: '↔', absent: '✗' };

/**
 * The marks of a try against the hidden word, by the same rule as the database's `guess_marks`: letters in the right
 * place first; then each other letter is "near" while the hidden word still has one of it left, else "absent". So a
 * letter that is in the word once is marked once.
 */
export const markGuess = (guess: string, word: string): Mark[] => {
  const marks: Mark[] = Array.from({ length: WORD_LENGTH }, () => 'absent');
  const pool: string[] = [];
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (guess[i] === word[i]) marks[i] = 'right';
    else pool.push(word[i] ?? '');
  }
  for (let i = 0; i < WORD_LENGTH; i += 1) {
    if (marks[i] === 'right') continue;
    const at = pool.indexOf(guess[i] ?? '');
    if (at >= 0) {
      marks[i] = 'near';
      pool.splice(at, 1);
    }
  }
  return marks;
};

const CODES: Readonly<Record<string, Mark>> = { c: 'right', p: 'near', a: 'absent' };

/** The database's marks ("ccpaa") as marks; null when the text isn't five of them. */
export const parseMarks = (raw: unknown): Mark[] | null => {
  if (typeof raw !== 'string' || !/^[cpa]{5}$/.test(raw)) return null;
  return [...raw].map((code) => CODES[code] as Mark);
};

/** League points for a found word, as the database's `guess_points`: 12 on the first try, 2 less for each try after it. */
export const pointsFor = (tries: number, solved: boolean): number => (solved && tries >= 1 && tries <= MAX_TRIES ? (MAX_TRIES + 1 - tries) * 2 : 0);

const RANK: Readonly<Record<Mark, number>> = { absent: 0, near: 1, right: 2 };

/** What the keyboard shows for each letter tried: the best mark it got in any try. */
export const letterMarks = (guesses: readonly Guess[]): ReadonlyMap<string, Mark> => {
  const best = new Map<string, Mark>();
  for (const { word, marks } of guesses) {
    [...word].forEach((letter, i) => {
      const mark = marks[i] ?? 'absent';
      const known = best.get(letter);
      if (known === undefined || RANK[mark] > RANK[known]) best.set(letter, mark);
    });
  }
  return best;
};

/** Whether a try found the word. */
export const isSolved = (marks: readonly Mark[]): boolean => marks.length === WORD_LENGTH && marks.every((mark) => mark === 'right');
