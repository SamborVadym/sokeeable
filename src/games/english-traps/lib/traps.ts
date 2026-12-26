import type { SupabaseClient } from '@supabase/supabase-js';
import type { EnglishLevel } from '../../../types/learner';
import { shuffle } from '../../../utils/seededRandom';
import { FALLBACK_TRAPS } from '../data/fallbackTraps';
import type { Trap, TrapLevel, TrapQuestion, TrapReveal } from '../types/traps';
import { TRAP_TOPICS } from '../utils/traps';

const LEVELS: readonly TrapLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** A trap from the server (no answer), or null when it is not a usable one (so a bad row never breaks the game). */
export const fromRow = (row: unknown): TrapQuestion | null => {
  if (!isRecord(row)) return null;
  const { id, prompt, options } = row;
  const topic = TRAP_TOPICS.find((value) => value === row['topic']);
  const level = LEVELS.find((value) => value === row['level']);
  if (!isText(id) || !topic || !level || !isText(prompt)) return null;
  if (!Array.isArray(options) || options.length < 2 || !options.every(isText) || new Set(options).size !== options.length) return null;
  return { id, topic, level, prompt, options };
};

/** The server's reply to an answer; null when it isn't one. */
export const parseReveal = (raw: unknown): TrapReveal | null => {
  if (!isRecord(raw)) return null;
  const answer = raw['answer'];
  const explanationUk = raw['explanation_uk'];
  const explanationEn = isText(raw['explanation_en']) ? raw['explanation_en'] : null;
  const example = raw['example_en'];
  const streak = count(raw['streak']);
  const best = count(raw['best']);
  if (!isText(answer) || !isText(explanationUk) || !isText(example) || streak === null || best === null) return null;
  return { answer, explanationUk, explanationEn, example, streak, best };
};

const call = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

/** Starts a run on the server (ending the player's earlier one); null when it can't. */
export const startRun = async (client: SupabaseClient): Promise<string | null> => {
  const id = await call(client, 'start_traps_run');
  return isText(id) ? id : null;
};

/** The run's next traps for the player's English level, without answers; null when the server can't give a full round. */
export const nextTraps = async (client: SupabaseClient, run: string, total: number, level: EnglishLevel): Promise<TrapQuestion[] | null> => {
  const data = await call(client, 'next_traps', { p_run: run, p_count: total, p_level: level });
  if (!Array.isArray(data)) return null;
  const traps = data.map(fromRow).filter((trap): trap is TrapQuestion => trap !== null);
  return traps.length === total ? traps : null;
};

/** Checks an answer on the server; null when it couldn't be checked. */
export const answerTrap = async (client: SupabaseClient, run: string, trap: string, answer: string): Promise<TrapReveal | null> =>
  parseReveal(await call(client, 'answer_trap', { p_run: run, p_trap: trap, p_answer: answer }));

/** Ends the run when the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_traps_run', { p_run: run });
};

/** A round from the bundled traps, for playing without the server. */
export const localTraps = (total: number, random: () => number): Trap[] => shuffle(FALLBACK_TRAPS, random).slice(0, total);
