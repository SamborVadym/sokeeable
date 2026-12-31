import type { GuessFinish, Mark } from '../types/guess';
import { gameShareUrl } from '../../../utils/resultShare';


/** The address parameter of a shared link that names the group of words a friend's first round must not come from. */
export const SKIP_PARAM = 'skip';

/** How many groups the hidden words are split into: a link names one, so it never gives the word away. */
export const WORD_GROUPS = 32;

const SQUARES: Readonly<Record<Mark, string>> = { right: '🟩', near: '🟨', absent: '🟥' };

/** The group of a word, 0 to 31: the same rule as the database's `guess_word_group`. */
export const wordGroup = (word: string): number => {
  let hash = 0;
  for (const letter of word) hash = (hash * 31 + (letter.codePointAt(0) ?? 0)) % 1000003;
  return hash % WORD_GROUPS;
};

/** The group a link asks to skip; null when there is none or it isn't one. */
export const parseSkip = (value: string | null): number | null => {
  if (value === null || !/^\d{1,2}$/.test(value)) return null;
  const group = Number(value);
  return group < WORD_GROUPS ? group : null;
};

/**
 * The link in a shared result: it opens the game's start page (with the rules), and the friend's first round is never a
 * word of the sharer's word's group, so it is a different word. Nobody can read the word from it: a group has many words.
 */
export const shareUrl = (word: string): string => gameShareUrl('/guess-the-word', { [SKIP_PARAM]: String(wordGroup(word)) });

/**
 * The tries of a shared result without giving the word away: a blank line, then a row of coloured squares for each try.
 * They follow the shared lines ("🟩 I found the hidden word in Guess the Word in 4 tries!").
 */
export const shareSquares = (finish: GuessFinish): string[] => ['', ...finish.guesses.map(({ marks }) => marks.map((mark) => SQUARES[mark]).join(''))];
