import type { MessageKey } from '../types/i18n';
import type { MistakeReveal } from '../types/mistakes';
import { sentenceText } from './sentence';

/** The right answer as one line for the end screen: the option, the sentence, the text to type, or a verb's forms. */
export const answerText = (reveal: MistakeReveal): string => {
  if (reveal.kind === 'choice') return reveal.answer;
  if (reveal.kind === 'listen') return reveal.text;
  if (reveal.kind === 'forms') return `${reveal.past.join(' / ')} · ${reveal.participle.join(' / ')}`;
  return sentenceText(reveal.words, reveal.ending);
};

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
