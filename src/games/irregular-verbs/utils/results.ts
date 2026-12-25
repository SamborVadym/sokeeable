import type { MessageKey } from '../types/i18n';
import type { Answered } from '../types/verbs';

/** The line under the score: more praise for more verbs with both forms right. */
export const praiseKey = (answered: readonly Answered[], total: number): MessageKey => {
  const right = answered.filter(({ mark }) => mark === 'r').length;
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
