import type { SupabaseClient } from '@supabase/supabase-js';
import type { EnglishLevel } from '../../../types/learner';
import type { Mark, SecondLanguage, VerbItem, VerbReply, VerbStart } from '../types/verbs';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const forms = (value: unknown): string[] | null => (Array.isArray(value) && value.length > 0 && value.every(isText) ? value : null);
const MARKS: readonly Mark[] = ['r', 'h', 'w', 't'];

/** A verb from the server; null when it isn't one. */
export const parseItem = (raw: unknown): VerbItem | null => {
  if (!isRecord(raw) || !isText(raw['base']) || !isText(raw['meaning']) || !isText(raw['translation'])) return null;
  const pos = count(raw['pos']);
  return pos === null || pos < 1 ? null : { pos, base: raw['base'], meaning: raw['meaning'], translation: raw['translation'] };
};

/** A round from `start_irregular_run`; null when the reply isn't one. */
export const parseStart = (raw: unknown): VerbStart | null => {
  if (!isRecord(raw) || !isText(raw['run'])) return null;
  const total = count(raw['total']);
  const item = parseItem(raw['item']);
  return total && item ? { run: raw['run'], total, item } : null;
};

/** The reply to an answer from `answer_irregular`; null when it isn't one. */
export const parseReply = (raw: unknown): VerbReply | null => {
  if (!isRecord(raw) || typeof raw['pastRight'] !== 'boolean' || typeof raw['participleRight'] !== 'boolean' || typeof raw['over'] !== 'boolean') return null;
  const mark = MARKS.find((value) => value === raw['mark']);
  const right = count(raw['right']);
  const past = forms(raw['past']);
  const participle = forms(raw['participle']);
  if (!mark || right === null || !past || !participle) return null;
  return {
    mark,
    pastRight: raw['pastRight'],
    participleRight: raw['participleRight'],
    past,
    participle,
    right,
    over: raw['over'],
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
export const startRun = async (client: SupabaseClient, level: EnglishLevel, lang: SecondLanguage, recent: readonly string[]): Promise<VerbStart | null> =>
  parseStart(await call(client, 'start_irregular_run', { p_level: level, p_lang: lang, p_recent: recent }));

/** Checks an answer on the server (`late`: the clock ran out first); null when it couldn't be checked. */
export const sendAnswer = async (client: SupabaseClient, run: string, past: string, participle: string, late: boolean): Promise<VerbReply | null> =>
  parseReply(await call(client, 'answer_irregular', { p_run: run, p_past: past, p_participle: participle, p_late: late }));

/** The next verb (its clock starts on the server now); null when there is none or it couldn't be had. */
export const nextVerb = async (client: SupabaseClient, run: string): Promise<VerbItem | null> => parseItem(await call(client, 'next_irregular_verb', { p_run: run }));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_irregular_run', { p_run: run });
};
