import type { MessageKey } from '../types/i18n';
import type { Answered } from '../types/verbs';

/** Sentences right. */
export const rightCount = (answered: readonly Answered[]): number => answered.filter(({ correct }) => correct).length;

/** The line under the score: more praise for more sentences right. */
export const praiseKey = (right: number, total: number): MessageKey => {
  if (right === total) return 'results.perfect';
  return right >= total * 0.6 ? 'results.good' : 'results.practice';
};

/** What the end screen says about counting: points, counts, too fast, sign in, played offline, or ended early. */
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

/** A sentence with its gap filled. */
export const filled = (sentence: string, form: string): string => sentence.replace('___', form);
