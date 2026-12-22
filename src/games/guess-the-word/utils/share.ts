import type { GuessFinish, Mark } from '../types/guess';
import { MAX_TRIES } from './marks';

/** Where a shared result points. */
export const SHARE_URL = 'https://samborvadym.github.io/sokeeable/guess-the-word';

const SQUARES: Readonly<Record<Mark, string>> = { right: '🟩', near: '🟨', absent: '🟥' };

/**
 * A result to share without giving the word away: the title (with the word of the day's number), the tries ("4/6", or
 * "X/6" when the word wasn't found), a row of coloured squares for each try, and the link.
 */
export const shareText = (finish: GuessFinish, title: string): string => {
  const heading = finish.number === null ? title : `${title} #${finish.number}`;
  const score = `${finish.solved ? finish.guesses.length : 'X'}/${MAX_TRIES}`;
  const rows = finish.guesses.map(({ marks }) => marks.map((mark) => SQUARES[mark]).join(''));
  return [`${heading} ${score}`, '', ...rows, '', SHARE_URL].join('\n');
};
