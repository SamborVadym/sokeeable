import type { SupabaseClient } from '@supabase/supabase-js';
import type { EnglishLevel } from '../../../types/learner';
import type { PhrasalItem, PhrasalReply, PhrasalStart } from '../types/phrasal';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** A sentence from the server; null when it isn't one (four different options and a gap). */
export const parseItem = (raw: unknown): PhrasalItem | null => {
  if (!isRecord(raw) || !isText(raw['sentence']) || !raw['sentence'].includes('___') || !Array.isArray(raw['options'])) return null;
  const pos = count(raw['pos']);
  const options = raw['options'].filter(isText);
  if (pos === null || pos < 1 || options.length !== 4 || new Set(options).size !== 4) return null;
  return { pos, sentence: raw['sentence'], options };
};

/** A round from `start_phrasal_run`; null when the reply isn't one. */
export const parseStart = (raw: unknown): PhrasalStart | null => {
  if (!isRecord(raw) || !isText(raw['run'])) return null;
  const total = count(raw['total']);
  const item = parseItem(raw['item']);
  return total && item ? { run: raw['run'], total, item } : null;
};

/** The reply to an answer from `answer_phrasal`; null when it isn't one. */
export const parseReply = (raw: unknown): PhrasalReply | null => {
  if (!isRecord(raw) || typeof raw['correct'] !== 'boolean' || typeof raw['over'] !== 'boolean') return null;
  const { answer, phrase, meaning, uk } = raw;
  const right = count(raw['right']);
  const next = raw['next'] === null || raw['next'] === undefined ? null : parseItem(raw['next']);
  if (!isText(answer) || !isText(phrase) || !isText(meaning) || !isText(uk) || right === null || (!raw['over'] && !next)) return null;
  return {
    correct: raw['correct'],
    answer,
    phrase,
    meaning,
    uk,
    right,
    over: raw['over'],
    next,
    counted: raw['counted'] === true,
    points: count(raw['points']) ?? 0,
  };
};

const call = async (client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

/** Starts a round on the server; null when it can't. */
export const startRun = async (client: SupabaseClient, level: EnglishLevel, recent: readonly string[]): Promise<PhrasalStart | null> =>
  parseStart(await call(client, 'start_phrasal_run', { p_level: level, p_recent: recent }));

/** Checks an answer on the server; null when it couldn't be checked. */
export const sendAnswer = async (client: SupabaseClient, run: string, picked: string): Promise<PhrasalReply | null> =>
  parseReply(await call(client, 'answer_phrasal', { p_run: run, p_answer: picked }));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_phrasal_run', { p_run: run });
};
