import type { MessageKey } from '../types/i18n';

/** The end screen's heading: solved, out of mistakes, or just finished (ended early). */
export const titleKey = (ended: boolean, missed: number): MessageKey => {
  if (ended) return 'results.title';
  return missed === 0 ? 'results.won' : 'results.lost';
};

/** The line under the score: every group, most of them, or practice. */
export const praiseKey = (found: number, size: number, mistakes: number): MessageKey => {
  if (found === size) return mistakes === 0 ? 'results.perfect' : 'results.solved';
  return found > 0 ? 'results.good' : 'results.practice';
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
