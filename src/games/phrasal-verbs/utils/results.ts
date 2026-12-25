import type { MessageKey } from '../types/i18n';
import type { Answered } from '../types/phrasal';

/** The line under the score: more praise for more right answers. */
export const praiseKey = (answered: readonly Answered[], total: number): MessageKey => {
  const right = answered.filter(({ correct }) => correct).length;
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

/** The sentence split at its gap: the text before it and the text after it. */
export const splitGap = (sentence: string): { before: string; after: string } => {
  const at = sentence.indexOf('___');
  return at < 0 ? { before: sentence, after: '' } : { before: sentence.slice(0, at), after: sentence.slice(at + 3) };
};
