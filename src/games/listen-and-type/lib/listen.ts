import type { SupabaseClient } from '@supabase/supabase-js';
import type { EnglishLevel } from '../../../types/learner';
import type { ListenItem, ListenKind, ListenReply, ListenStart, Mark } from '../types/listen';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const textOrNull = (value: unknown): string | null => (isText(value) ? value : null);
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const MARKS: readonly Mark[] = ['r', 'c', 'w'];

/** An item from the server; null when it isn't one. */
export const parseItem = (raw: unknown): ListenItem | null => {
  if (!isRecord(raw) || !isText(raw['text'])) return null;
  const pos = count(raw['pos']);
  return pos === null || pos < 1 ? null : { pos, text: raw['text'], meaning: textOrNull(raw['meaning']), uk: textOrNull(raw['uk']) };
};

/** A round from `start_listen_run`; null when the reply isn't one. */
export const parseStart = (raw: unknown): ListenStart | null => {
  if (!isRecord(raw) || !isText(raw['run'])) return null;
  const kind = raw['kind'] === 'word' || raw['kind'] === 'sentence' ? raw['kind'] : null;
  const total = count(raw['total']);
  const item = parseItem(raw['item']);
  return kind && total && item ? { run: raw['run'], kind, total, item } : null;
};

/** The reply to an answer from `answer_listen`; null when it isn't one. */
export const parseReply = (raw: unknown): ListenReply | null => {
  if (!isRecord(raw) || typeof raw['correct'] !== 'boolean' || typeof raw['over'] !== 'boolean' || !isText(raw['text'])) return null;
  const mark = MARKS.find((value) => value === raw['mark']);
  const right = count(raw['right']);
  const clean = count(raw['clean']);
  const accept = Array.isArray(raw['accept']) ? raw['accept'].filter(isText) : null;
  const next = raw['next'] === null || raw['next'] === undefined ? null : parseItem(raw['next']);
  if (!mark || right === null || clean === null || !accept || (!raw['over'] && !next)) return null;
  return {
    correct: raw['correct'],
    mark,
    text: raw['text'],
    accept,
    meaning: textOrNull(raw['meaning']),
    uk: textOrNull(raw['uk']),
    right,
    clean,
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
export const startRun = async (client: SupabaseClient, kind: ListenKind, level: EnglishLevel, recent: readonly string[]): Promise<ListenStart | null> =>
  parseStart(await call(client, 'start_listen_run', { p_kind: kind, p_level: level, p_recent: recent }));

/** Checks an answer on the server; null when it couldn't be checked. */
export const sendAnswer = async (client: SupabaseClient, run: string, typed: string, clue: boolean): Promise<ListenReply | null> =>
  parseReply(await call(client, 'answer_listen', { p_run: run, p_answer: typed, p_clue: clue }));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_listen_run', { p_run: run });
};
