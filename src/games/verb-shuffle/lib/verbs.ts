import type { SupabaseClient } from '@supabase/supabase-js';
import type { Mode, Puzzle, PuzzleReply, SentenceResult, VerbStart } from '../types/verbs';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const isMode = (value: unknown): value is Mode => value === 'easy' || value === 'hard';
const texts = (value: unknown): string[] | null => (Array.isArray(value) && value.every(isText) ? value : null);

/** A puzzle from the server; null when it isn't one (three sentences with a gap, three or four different forms). */
export const parsePuzzle = (raw: unknown): Puzzle | null => {
  if (!isRecord(raw) || !isMode(raw['mode']) || !isText(raw['verb']) || !isText(raw['uk'])) return null;
  const pos = count(raw['pos']);
  const sentences = texts(raw['sentences']);
  const forms = texts(raw['forms']);
  if (pos === null || pos < 1 || !sentences || sentences.length !== 3 || sentences.some((sentence) => !sentence.includes('___'))) return null;
  if (!forms || forms.length < 3 || forms.length > 4 || new Set(forms).size !== forms.length) return null;
  return { pos, mode: raw['mode'], verb: raw['verb'], uk: raw['uk'], sentences, forms };
};

/** A round from `start_verb_run`; null when the reply isn't one. */
export const parseStart = (raw: unknown): VerbStart | null => {
  if (!isRecord(raw) || !isText(raw['run']) || !isMode(raw['mode'])) return null;
  const total = count(raw['total']);
  const puzzle = parsePuzzle(raw['puzzle']);
  if (!total || !puzzle) return null;
  return { run: raw['run'], mode: raw['mode'], total, puzzle };
};

const parseResult = (raw: unknown): SentenceResult | null => {
  if (!isRecord(raw) || typeof raw['correct'] !== 'boolean') return null;
  const { answer, tense, clue } = raw;
  const whyEn = raw['why_en'];
  const whyUk = raw['why_uk'];
  if (!isText(answer) || !isText(tense) || !isText(clue) || !isText(whyEn) || !isText(whyUk)) return null;
  return { correct: raw['correct'], answer, tense, whyEn, whyUk, clue };
};

/** The reply to a puzzle from `answer_verb`; null when it isn't one. */
export const parseReply = (raw: unknown): PuzzleReply | null => {
  if (!isRecord(raw) || typeof raw['over'] !== 'boolean' || !Array.isArray(raw['results'])) return null;
  const results = raw['results'].map(parseResult);
  const right = count(raw['right']);
  const next = raw['next'] === null || raw['next'] === undefined ? null : parsePuzzle(raw['next']);
  if (results.length !== 3 || results.some((result) => result === null) || right === null || (!raw['over'] && !next)) return null;
  return {
    results: results as SentenceResult[],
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

/** Starts a round of a mode on the server; null when it can't. */
export const startRun = async (client: SupabaseClient, mode: Mode, recent: readonly string[]): Promise<VerbStart | null> =>
  parseStart(await call(client, 'start_verb_run', { p_mode: mode, p_recent: recent }));

/** Checks the forms placed in the current puzzle's sentences on the server; null when they couldn't be checked. */
export const sendForms = async (client: SupabaseClient, run: string, forms: readonly string[]): Promise<PuzzleReply | null> =>
  parseReply(await call(client, 'answer_verb', { p_run: run, p_forms: forms }));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_verb_run', { p_run: run });
};
