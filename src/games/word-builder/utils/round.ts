import type { Round, RoundReply } from '../types/round';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const WORD = /^[a-z]{2,15}$/;

/** Reads the reply of `random_round` / `daily_round`; null for anything else (including no round at all). */
export const parseRoundReply = (value: unknown): RoundReply | null => {
  if (!isRecord(value) || typeof value['big_word'] !== 'string' || !WORD.test(value['big_word'])) return null;
  const bigWord = value['big_word'];
  if (value['known'] === true) return { kind: 'known', bigWord };
  if (!Array.isArray(value['answers'])) return null;
  const answers: string[] = [];
  const translations: Record<string, string> = {};
  if (typeof value['translation'] === 'string') translations[bigWord] = value['translation'];
  for (const item of value['answers']) {
    if (!isRecord(item) || typeof item['word'] !== 'string' || !WORD.test(item['word'])) continue;
    answers.push(item['word']);
    if (typeof item['uk'] === 'string') translations[item['word']] = item['uk'];
  }
  return { kind: 'round', round: { bigWord, answers, translations } };
};

/** The words the player can score with in a round, for its minimum word length (the game's dictionary for that round). */
export const roundDictionary = (round: Round, minLength: number): ReadonlySet<string> =>
  new Set(round.answers.filter((word) => word.length >= minLength));

/**
 * A round counts as played (saved, in the streak and the stats) only when it ran to its end with at least one word:
 * leaving with End game, or letting the clock run out with no word, is not a played round (Vadym).
 */
export const roundCounts = (endedEarly: boolean, words: number): boolean => !endedEarly && words > 0;
