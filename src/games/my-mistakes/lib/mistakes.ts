import type { SupabaseClient } from '@supabase/supabase-js';
import type { Mark, MistakeItem, MistakeReply, MistakeReveal, MistakeStart, PhraseHelp } from '../types/mistakes';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const textOrNull = (value: unknown): string | null => (isText(value) ? value : null);
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const texts = (value: unknown): string[] | null => (Array.isArray(value) && value.length > 0 && value.every(isText) ? value : null);
const maybeTexts = (value: unknown): string[] | null => (Array.isArray(value) && value.every(isText) ? value : null);
const isMark = (value: unknown): value is Mark => value === 'r' || value === 'c' || value === 'w';

/** A question from the server; null when it isn't one. */
export const parseItem = (raw: unknown): MistakeItem | null => {
  if (!isRecord(raw)) return null;
  const pos = count(raw['pos']);
  const level = isText(raw['level']) ? raw['level'] : null;
  if (pos === null || pos < 1 || level === null) return null;
  const { game, kind } = raw;
  if (kind === 'choice' && (game === 'grammar-quiz' || game === 'english-traps' || game === 'phrasal-verbs' || game === 'tense-detective' || game === 'verb-shuffle')) {
    const options = texts(raw['options']);
    return isText(raw['prompt']) && options ? { pos, game, kind, level, prompt: raw['prompt'], options } : null;
  }
  if (kind === 'order' && game === 'sentence-builder') {
    const tiles = texts(raw['tiles']);
    return tiles && isText(raw['ending']) && isText(raw['translation_uk'])
      ? { pos, game, kind, level, tiles, ending: raw['ending'], translationUk: raw['translation_uk'] }
      : null;
  }
  if (kind === 'listen' && game === 'listen-and-type') {
    return isText(raw['text']) && typeof raw['sentence'] === 'boolean'
      ? { pos, game, kind, level, text: raw['text'], sentence: raw['sentence'], meaning: textOrNull(raw['meaning']), uk: textOrNull(raw['uk']) }
      : null;
  }
  if (kind === 'forms' && game === 'irregular-verbs') {
    return isText(raw['base']) && isText(raw['meaning'])
      ? { pos, game, kind, level, base: raw['base'], meaning: raw['meaning'], translation: textOrNull(raw['translation']) }
      : null;
  }
  return null;
};

/** A Phrasal Verbs answer's whole verb with its meaning and translation; null for the other games. */
const parsePhrase = (raw: Record<string, unknown>): PhraseHelp | null =>
  isText(raw['phrase']) && isText(raw['meaning']) && isText(raw['uk']) ? { phrase: raw['phrase'], meaning: raw['meaning'], uk: raw['uk'] } : null;

/** A round from `start_mistake_run`: null when there is nothing to put right, undefined when the reply isn't one. */
export const parseStart = (raw: unknown): MistakeStart | null | undefined => {
  if (raw === null) return null;
  if (!isRecord(raw) || !isText(raw['run'])) return undefined;
  const total = count(raw['total']);
  const left = count(raw['left']);
  const item = parseItem(raw['item']);
  return total && left !== null && item ? { run: raw['run'], total, item, left } : undefined;
};

const parseReveal = (raw: Record<string, unknown>): MistakeReveal | null => {
  if (isText(raw['answer'])) {
    return {
      kind: 'choice',
      answer: raw['answer'],
      explanationUk: textOrNull(raw['explanation_uk']),
      explanationEn: textOrNull(raw['explanation_en']),
      example: textOrNull(raw['example_en']),
      phrase: parsePhrase(raw),
    };
  }
  const past = texts(raw['past']);
  const participle = texts(raw['participle']);
  if (past && participle && typeof raw['past_right'] === 'boolean' && typeof raw['participle_right'] === 'boolean') {
    return { kind: 'forms', past, participle, pastRight: raw['past_right'], participleRight: raw['participle_right'] };
  }
  const accept = maybeTexts(raw['accept']);
  if (isText(raw['text']) && accept) {
    return { kind: 'listen', text: raw['text'], accept, meaning: textOrNull(raw['meaning']), uk: textOrNull(raw['uk']) };
  }
  const words = texts(raw['words']);
  return words && isText(raw['ending']) && isText(raw['translation_uk'])
    ? { kind: 'order', words, ending: raw['ending'], translationUk: raw['translation_uk'] }
    : null;
};

/** The reply to an answer from `answer_mistake`; null when it isn't one. */
export const parseReply = (raw: unknown): MistakeReply | null => {
  if (!isRecord(raw) || typeof raw['correct'] !== 'boolean' || typeof raw['over'] !== 'boolean') return null;
  const reveal = parseReveal(raw);
  const right = count(raw['right']);
  const next = raw['over'] ? null : parseItem(raw['next']);
  if (!reveal || right === null || (!raw['over'] && !next)) return null;
  // A server from before Listen & Type mistakes sends no mark: right or wrong is all it knew.
  const fallback: Mark = raw['correct'] ? 'r' : 'w';
  const mark = isMark(raw['mark']) ? raw['mark'] : fallback;
  return {
    correct: raw['correct'],
    mark,
    reveal,
    right,
    over: raw['over'],
    next,
    counted: raw['counted'] === true,
    points: count(raw['points']) ?? 0,
    left: count(raw['left']),
  };
};

const call = async (client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? undefined : data;
  } catch {
    return undefined;
  }
};

/** Starts a round: null when there are no mistakes to put right, undefined when it can't start. */
export const startRun = async (client: SupabaseClient): Promise<MistakeStart | null | undefined> => {
  const data = await call(client, 'start_mistake_run', {});
  return data === undefined ? undefined : parseStart(data);
};

/** An answer: an option's text, a sentence's words in the order built (or a verb's two forms), or what was typed with whether the clue was open. */
export type MistakeAnswer = string | readonly string[] | { typed: string; clue: boolean };

const answerArgs = (run: string, answer: MistakeAnswer): Record<string, unknown> => {
  if (typeof answer === 'string') return { p_run: run, p_answer: answer };
  if ('typed' in answer) return { p_run: run, p_answer: answer.typed, p_clue: answer.clue };
  return { p_run: run, p_words: answer };
};

/** Checks an answer. Null when it couldn't be checked. */
export const sendAnswer = async (client: SupabaseClient, run: string, answer: MistakeAnswer): Promise<MistakeReply | null> =>
  parseReply(await call(client, 'answer_mistake', answerArgs(run, answer)));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_mistake_run', { p_run: run });
};
