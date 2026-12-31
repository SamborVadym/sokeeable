import type { SupabaseClient } from '@supabase/supabase-js';
import { LESSON_IDS } from '../data/lessons';
import type { LessonId, Mark, MeaningReply, RoundLesson, SentenceReply, Tense, TenseItem, TenseStart } from '../types/tense';

const TENSES: readonly Tense[] = [
  'present-simple',
  'present-continuous',
  'past-simple',
  'past-continuous',
  'present-perfect',
  'present-perfect-continuous',
  'will',
  'going-to',
  'past-perfect',
];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
export const isTense = (value: unknown): value is Tense => TENSES.some((tense) => tense === value);
const isLesson = (value: unknown): value is LessonId => LESSON_IDS.some((id) => id === value);
const isMark = (value: unknown): value is Mark => value === 'r' || value === 'h' || value === 'w';

/** A situation from the server; null when it isn't one (a lesson, a situation and two different sentences). */
export const parseItem = (raw: unknown): TenseItem | null => {
  if (!isRecord(raw) || !isText(raw['situation']) || !isLesson(raw['lesson']) || !Array.isArray(raw['options'])) return null;
  const pos = count(raw['pos']);
  const options = raw['options'].filter(isText);
  if (pos === null || pos < 1 || options.length !== 2 || options[0] === options[1]) return null;
  return { pos, lesson: raw['lesson'], situation: raw['situation'], options, meaning: raw['meaning'] === true };
};

/** A round from `start_tense_run`; null when the reply isn't one. */
export const parseStart = (raw: unknown): TenseStart | null => {
  if (!isRecord(raw) || !isText(raw['run'])) return null;
  const lesson = raw['lesson'];
  const total = count(raw['total']);
  const item = parseItem(raw['item']);
  if (!(lesson === 0 || isLesson(lesson)) || !total || !item) return null;
  return { run: raw['run'], lesson, total, item };
};

/** The reply to the meaning question from `answer_tense_meaning`; null when it isn't one. */
export const parseMeaning = (raw: unknown): MeaningReply | null =>
  isRecord(raw) && typeof raw['correct'] === 'boolean' && isTense(raw['tense']) ? { correct: raw['correct'], tense: raw['tense'] } : null;

/** The reply to a sentence from `answer_tense`; null when it isn't one. */
export const parseReply = (raw: unknown): SentenceReply | null => {
  if (!isRecord(raw) || typeof raw['correct'] !== 'boolean' || typeof raw['over'] !== 'boolean') return null;
  const { answer, tense, mark } = raw;
  const whyEn = raw['why_en'];
  const whyUk = raw['why_uk'];
  const right = count(raw['right']);
  const next = raw['next'] === null || raw['next'] === undefined ? null : parseItem(raw['next']);
  if (!isText(answer) || !isTense(tense) || !isMark(mark) || !isText(whyEn) || !isText(whyUk) || right === null || (!raw['over'] && !next)) return null;
  return {
    correct: raw['correct'],
    mark,
    answer,
    tense,
    whyEn,
    whyUk,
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

/** Starts a round of a lesson (0: the mixed round) on the server; null when it can't. */
export const startRun = async (client: SupabaseClient, lesson: RoundLesson, recent: readonly string[]): Promise<TenseStart | null> =>
  parseStart(await call(client, 'start_tense_run', { p_lesson: lesson, p_recent: recent }));

/** Checks the meaning of the current situation on the server; null when it couldn't be checked. */
export const sendMeaning = async (client: SupabaseClient, run: string, tense: Tense): Promise<MeaningReply | null> =>
  parseMeaning(await call(client, 'answer_tense_meaning', { p_run: run, p_tense: tense }));

/** Checks the current situation's sentence on the server; null when it couldn't be checked. */
export const sendAnswer = async (client: SupabaseClient, run: string, picked: string): Promise<SentenceReply | null> =>
  parseReply(await call(client, 'answer_tense', { p_run: run, p_sentence: picked }));

/** Ends a round the player leaves; never fails. */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_tense_run', { p_run: run });
};
