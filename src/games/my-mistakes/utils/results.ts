import type { MessageKey } from '../types/i18n';

/** The line under the score: more praise for more put right. */
export const praiseKey = (right: number, total: number): MessageKey => {
  if (right === total) return 'results.perfect';
  return right >= total * 0.6 ? 'results.good' : 'results.practice';
};

/** What the end screen says about counting: points (shown under Kee), too fast, or ended early. */
export const countNote = ({ ended, counted, points }: { ended: boolean; counted: boolean; points: number }): MessageKey | null => {
  if (ended) return 'results.ended';
  if (!counted) return 'results.notCounted';
  return points > 0 ? null : 'results.counts';
};
