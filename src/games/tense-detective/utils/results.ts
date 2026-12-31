import type { MessageKey } from '../types/i18n';
import type { Answered, Mark } from '../types/tense';

/** Situations solved: the meaning and the sentence both right ('r'). */
export const solvedCount = (answered: readonly Answered[]): number => answered.filter(({ mark }) => mark === 'r').length;

/** The line under the score: more praise for more situations solved. */
export const praiseKey = (answered: readonly Answered[], total: number): MessageKey => {
  const right = solvedCount(answered);
  if (right === total) return 'results.perfect';
  return right >= total * 0.6 ? 'results.good' : 'results.practice';
};

/** What the end screen says about counting: points, badges only, too fast, sign in, played offline, or ended early. */
export const countNote = ({
  ended,
  online,
  signedIn,
  counted,
  points,
}: {
  ended: boolean;
  online: boolean;
  signedIn: boolean;
  counted: boolean;
  points: number;
}): MessageKey => {
  if (ended) return 'results.ended';
  if (!online) return 'results.offline';
  if (!signedIn) return 'results.signIn';
  if (!counted) return 'results.notCounted';
  return points > 0 ? 'results.points' : 'results.counts';
};

/** The sign of each mark, so solved, half and wrong never rest on colour alone, and its colour. */
export const MARK_SIGNS: Readonly<Record<Mark, string>> = { r: '✓', h: '½', w: '✗' };
export const MARK_CLASSES: Readonly<Record<Mark, string>> = { r: 'text-emerald-400', h: 'text-amber-300', w: 'text-rose-300' };

/** A sentence's mark: wrong, solved (no meaning question, or its meaning right), or the right sentence after a wrong meaning. */
export const markOf = (rightSentence: boolean, meaningRight: boolean): Mark => {
  if (!rightSentence) return 'w';
  return meaningRight ? 'r' : 'h';
};

/** How an answered situation is read out next to its sign. */
export const markKey = (mark: Mark): MessageKey => {
  if (mark === 'r') return 'results.solved';
  return mark === 'h' ? 'results.half' : 'results.wrong';
};

/** What the verdict under the sentences says. */
export const verdictKey = (mark: Mark): MessageKey => {
  if (mark === 'r') return 'round.correct';
  return mark === 'h' ? 'round.half' : 'round.wrong';
};
