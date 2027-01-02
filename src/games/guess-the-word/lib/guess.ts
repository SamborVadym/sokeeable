import type { SupabaseClient } from '@supabase/supabase-js';
import type { Guess, GuessFinish, GuessReply, GuessRound, GuessStats, Rejection } from '../types/guess';
import { MAX_TRIES, parseMarks } from '../utils/marks';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const isWord = (value: unknown): value is string => typeof value === 'string' && /^[a-z]{5}$/.test(value);
const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

const parseGuess = (raw: unknown): Guess | null => {
  if (!isRecord(raw) || !isWord(raw['word'])) return null;
  const marks = parseMarks(raw['marks']);
  return marks ? { word: raw['word'], marks } : null;
};

const parseGuesses = (raw: unknown): Guess[] | null => {
  if (!Array.isArray(raw) || raw.length > MAX_TRIES) return null;
  const guesses = raw.map(parseGuess);
  return guesses.every((guess) => guess !== null) ? (guesses as Guess[]) : null;
};

/** The day and number of a word of the day (both null for practice); null when they don't fit. */
const parseDaily = (raw: Record<string, unknown>): { daily: string | null; number: number | null } | null => {
  if (raw['daily'] === null || raw['daily'] === undefined) return { daily: null, number: null };
  const number = count(raw['number']);
  return isDay(raw['daily']) && number !== null ? { daily: raw['daily'], number } : null;
};

/** A round from `start_guess_run`; null when the reply isn't one. */
export const parseRound = (raw: unknown): GuessRound | null => {
  if (!isRecord(raw) || !isText(raw['run']) || typeof raw['over'] !== 'boolean' || typeof raw['solved'] !== 'boolean') return null;
  const guesses = parseGuesses(raw['guesses']);
  const daily = parseDaily(raw);
  if (!guesses || !daily) return null;
  return { run: raw['run'], ...daily, guesses, over: raw['over'], solved: raw['solved'] };
};

const REASONS: readonly Rejection[] = ['length', 'unknown', 'unchecked', 'repeat', 'over'];

/** The answer to a try; null when the reply isn't one. */
export const parseReply = (raw: unknown): GuessReply | null => {
  if (!isRecord(raw) || typeof raw['ok'] !== 'boolean') return null;
  const word = typeof raw['word'] === 'string' ? raw['word'] : '';
  if (!raw['ok']) {
    const reason = REASONS.find((value) => value === raw['reason']);
    return reason ? { ok: false, word, reason } : null;
  }
  const marks = parseMarks(raw['marks']);
  const tries = count(raw['tries']);
  if (!isWord(word) || !marks || tries === null || typeof raw['over'] !== 'boolean' || typeof raw['solved'] !== 'boolean') return null;
  return { ok: true, word, marks, tries, over: raw['over'], solved: raw['solved'] };
};

/** The end of a round from `finish_guess_run`; null when the reply isn't one. */
export const parseFinish = (raw: unknown): GuessFinish | null => {
  if (!isRecord(raw) || !isWord(raw['word']) || !isText(raw['meaning']) || !isText(raw['uk']) || typeof raw['solved'] !== 'boolean') return null;
  const guesses = parseGuesses(raw['guesses']);
  const daily = parseDaily(raw);
  if (!guesses || !daily) return null;
  return {
    word: raw['word'],
    meaning: raw['meaning'],
    uk: raw['uk'],
    solved: raw['solved'],
    guesses,
    ...daily,
    ended: raw['ended'] === true,
    counted: raw['counted'] === true,
    points: count(raw['points']) ?? 0,
  };
};

/** The player's numbers from `my_guess_stats`; null when there are none or the reply isn't them. */
export const parseStats = (raw: unknown): GuessStats | null => {
  if (!isRecord(raw)) return null;
  const played = count(raw['played']);
  const solved = count(raw['solved']);
  const streak = count(raw['streak']);
  const bestStreak = count(raw['best_streak']);
  const tries = Array.isArray(raw['tries']) ? raw['tries'].map(count) : [];
  if (played === null || solved === null || streak === null || bestStreak === null || tries.length !== MAX_TRIES || tries.some((n) => n === null)) return null;
  return { played, solved, tries: tries as number[], streak, bestStreak };
};

const call = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

/**
 * Starts a round (the word of the day, or a practice word the tab hasn't had lately; never a word of the group `skip`,
 * from a friend's shared result); null when the server can't.
 */
export const startRun = async (client: SupabaseClient, daily: boolean, recent: readonly string[], skip: number | null = null): Promise<GuessRound | null> =>
  parseRound(await call(client, 'start_guess_run', { p_daily: daily, p_recent: recent, ...(skip === null ? {} : { p_skip: skip }) }));

/** Sends a try; null when the server didn't answer. */
export const sendGuess = async (client: SupabaseClient, run: string, word: string): Promise<GuessReply | null> =>
  parseReply(await call(client, 'guess_word', { p_run: run, p_word: word }));

/** The end of a round once it is over (found, six tries, or End game); null when it can't be read. */
export const finishRun = async (client: SupabaseClient, run: string): Promise<GuessFinish | null> => parseFinish(await call(client, 'finish_guess_run', { p_run: run }));

/** Leaves a round early (End game); never fails (finishing it then shows the word). */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_guess_run', { p_run: run });
};

/** The signed-in player's numbers; null when they can't be read. */
export const fetchStats = async (client: SupabaseClient): Promise<GuessStats | null> => parseStats(await call(client, 'my_guess_stats'));
