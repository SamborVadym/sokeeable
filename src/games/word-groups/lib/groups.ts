import type { SupabaseClient } from '@supabase/supabase-js';
import type { EnglishLevel } from '../../../types/learner';
import type { FoundGroup, GroupSize, GroupsStart, GuessReply } from '../types/groups';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const isSize = (value: unknown): value is GroupSize => value === 3 || value === 4;
const VERDICTS: readonly GuessReply['verdict'][] = ['right', 'near', 'wrong', 'repeat'];

/** A group from the server; null when it isn't one. */
export const parseGroup = (raw: unknown): FoundGroup | null => {
  if (!isRecord(raw) || !isText(raw['title']) || !isText(raw['uk']) || !Array.isArray(raw['words'])) return null;
  const words = raw['words'].filter(isText);
  if (words.length !== raw['words'].length || words.length < 3) return null;
  return { title: raw['title'], uk: raw['uk'], words };
};

/** A round from `start_group_run`; null when the reply isn't one (size × size different words). */
export const parseStart = (raw: unknown): GroupsStart | null => {
  if (!isRecord(raw) || !isText(raw['run']) || !isSize(raw['size']) || !Array.isArray(raw['words'])) return null;
  const { size } = raw;
  const words = raw['words'].filter(isText);
  const tries = count(raw['tries']);
  if (!tries || words.length !== size * size || new Set(words).size !== words.length) return null;
  return { run: raw['run'], size, words, tries };
};

/** The reply to a guess from `guess_group`; null when it isn't one. */
export const parseReply = (raw: unknown): GuessReply | null => {
  if (!isRecord(raw) || !VERDICTS.includes(raw['verdict'] as GuessReply['verdict']) || typeof raw['over'] !== 'boolean') return null;
  const verdict = raw['verdict'] as GuessReply['verdict'];
  const tries = count(raw['tries']);
  const group = raw['group'] === null || raw['group'] === undefined ? null : parseGroup(raw['group']);
  const rest = Array.isArray(raw['rest']) ? raw['rest'].map(parseGroup) : [];
  if (tries === null || (verdict === 'right') !== (group !== null) || rest.some((item) => item === null)) return null;
  return {
    verdict,
    group,
    tries,
    over: raw['over'],
    rest: rest as FoundGroup[],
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
export const startRun = async (client: SupabaseClient, size: GroupSize, level: EnglishLevel, recent: readonly string[]): Promise<GroupsStart | null> =>
  parseStart(await call(client, 'start_group_run', { p_size: size, p_level: level, p_recent: recent }));

/** Checks a guess on the server; null when it couldn't be checked. */
export const sendGuess = async (client: SupabaseClient, run: string, words: readonly string[]): Promise<GuessReply | null> =>
  parseReply(await call(client, 'guess_group', { p_run: run, p_words: words }));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_group_run', { p_run: run });
};
