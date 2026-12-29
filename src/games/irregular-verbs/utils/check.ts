import type { Mark } from '../types/verbs';

/**
 * Where a typed form splits into words: spaces, English punctuation and the curly quotes and dashes a phone types (a
 * phone adds a full stop after two taps on the space bar). Digits and letters that aren't English stay in the word.
 */
const SEPARATORS = /[\s!-/:-@[-`{-~‘’“”«»…–—]+/;

/**
 * The words of a typed form: lower case, split at spaces and punctuation, without "or" (so "was / were" and
 * "learned or learnt" are two words). The same as `irregular_form_right` in the database.
 */
export const formWords = (typed: string): string[] =>
  typed
    .toLowerCase()
    .split(SEPARATORS)
    .filter((word) => word !== '' && word !== 'or');

/** Whether a typed form is right: at least one word, and every word one of the verb's right forms. As `irregular_form_right`. */
export const isFormRight = (typed: string, options: readonly string[]): boolean => {
  const words = formWords(typed);
  return words.length > 0 && words.every((word) => options.includes(word));
};

/** How a verb went: both forms right, one, neither, or the time ran out (then nothing counts). As `answer_irregular`. */
export const markOf = (pastRight: boolean, participleRight: boolean, late: boolean): Mark => {
  if (late) return 't';
  if (pastRight && participleRight) return 'r';
  return pastRight || participleRight ? 'h' : 'w';
};

/** Verbs with both forms right: the round's score, and its league points when it counts. As `irregular_points`. */
export const pointsFor = (marks: readonly Mark[]): number => marks.filter((mark) => mark === 'r').length;
