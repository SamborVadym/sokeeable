import type { SupabaseClient } from '@supabase/supabase-js';
import { readRecord } from '../../../lib/readRecord';
import type { Read } from '../../../types/read';
import type { CreatedDuel } from '../../../types/duelLimit';
import { createDuelWith } from '../../../lib/duelLimit';
import { dailyLimitOf } from '../../../utils/duelLimit';
import type { EnglishLevel } from '../../../types/learner';
import type { AnswerReply, Card, DuelPlayer, DuelSide, Finish, Mistake, SwipeDuel, SwipeRound } from '../types/swipe';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

const parseCard = (raw: unknown): Card | null => (isRecord(raw) && isText(raw['word']) && isText(raw['definition']) ? { word: raw['word'], definition: raw['definition'] } : null);

/** A round from `start_swipe_run` or `start_swipe_duel_turn`; null when the reply isn't one. */
export const parseRound = (raw: unknown): SwipeRound | null => {
  if (!isRecord(raw) || !isText(raw['run']) || !Array.isArray(raw['cards'])) return null;
  const cards = raw['cards'].map(parseCard);
  const answered = count(raw['answered']);
  const correct = count(raw['correct']);
  const wrong = count(raw['wrong']);
  const msLeft = count(raw['ms_left']);
  if (cards.length === 0 || cards.some((card) => card === null) || answered === null || correct === null || wrong === null || msLeft === null) return null;
  return { run: raw['run'], cards: cards as Card[], answered, correct, wrong, msLeft };
};

/** The answer to a card; null when the reply isn't one. */
export const parseAnswer = (raw: unknown): AnswerReply | null => {
  if (!isRecord(raw) || typeof raw['ok'] !== 'boolean') return null;
  if (!raw['ok']) return raw['reason'] === 'order' || raw['reason'] === 'time' ? { ok: false, reason: raw['reason'] } : null;
  const correct = count(raw['correct']);
  const wrong = count(raw['wrong']);
  return typeof raw['right'] === 'boolean' && correct !== null && wrong !== null ? { ok: true, right: raw['right'], correct, wrong } : null;
};

const parseMistake = (raw: unknown): Mistake | null =>
  isRecord(raw) && isText(raw['word']) && isText(raw['definition']) && isText(raw['shown']) && typeof raw['yes'] === 'boolean'
    ? { word: raw['word'], definition: raw['definition'], shown: raw['shown'], yes: raw['yes'] }
    : null;

/** The end of a round from `finish_swipe_run`; null when the reply isn't one. */
export const parseFinish = (raw: unknown): Finish | null => {
  if (!isRecord(raw)) return null;
  const correct = count(raw['correct']);
  const wrong = count(raw['wrong']);
  const mistakes = Array.isArray(raw['mistakes']) ? raw['mistakes'].map(parseMistake) : null;
  if (correct === null || wrong === null || !mistakes || mistakes.some((mistake) => mistake === null)) return null;
  return { correct, wrong, mistakes: mistakes as Mistake[], counted: raw['counted'] === true, best: count(raw['best']) };
};

const parsePlayer = (raw: unknown): DuelPlayer | null => {
  if (!isRecord(raw)) return null;
  return { name: isText(raw['name']) ? raw['name'] : null, avatar: isText(raw['avatar']) ? raw['avatar'] : null, deleted: raw['deleted'] === true, guest: raw['guest'] === true };
};

const TURNS = ['none', 'ready', 'playing', 'done'] as const;
const parseSide = (raw: unknown): DuelSide | null => {
  if (!isRecord(raw) || !TURNS.includes(raw['turn'] as DuelSide['turn'])) return null;
  return { turn: raw['turn'] as DuelSide['turn'], score: count(raw['score']), wrong: count(raw['wrong']) };
};

const STATUSES = ['open', 'ready', 'done', 'expired'] as const;
const WINNERS = ['me', 'them', 'creator', 'opponent', 'draw'] as const;

/** A duel from `get_swipe_duel`; null when there is no such duel or the reply isn't one. */
export const parseDuel = (raw: unknown): SwipeDuel | null => {
  if (!isRecord(raw) || !isText(raw['id']) || !STATUSES.includes(raw['status'] as SwipeDuel['status'])) return null;
  const me = raw['me'] === 'creator' || raw['me'] === 'opponent' ? raw['me'] : null;
  const sides = Array.isArray(raw['sides']) ? raw['sides'].map(parseSide) : null;
  return {
    id: raw['id'],
    status: raw['status'] as SwipeDuel['status'],
    me,
    creator: parsePlayer(raw['creator']),
    opponent: parsePlayer(raw['opponent']),
    mine: parseSide(raw['mine']),
    theirs: parseSide(raw['theirs']),
    sides: sides && sides.length === 2 && sides[0] && sides[1] ? [sides[0], sides[1]] : null,
    winner: WINNERS.includes(raw['winner'] as SwipeDuel['winner'] & string) ? (raw['winner'] as SwipeDuel['winner']) : null,
    dailyLimit: dailyLimitOf(raw),
  };
};

const call = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

/** Starts a round on a new deck for the player's English level; null when the server can't. */
export const startRun = async (client: SupabaseClient, level: EnglishLevel): Promise<SwipeRound | null> =>
  parseRound(await call(client, 'start_swipe_run', { p_level: level }));

/** Sends the answer to card number `index` (true = "it matches"); null when the server didn't answer. */
export const answerCard = async (client: SupabaseClient, run: string, index: number, yes: boolean): Promise<AnswerReply | null> =>
  parseAnswer(await call(client, 'answer_swipe_card', { p_run: run, p_index: index, p_yes: yes }));

/** The end of a round once it is over (or after End game); null when it can't be read. */
export const finishRun = async (client: SupabaseClient, run: string): Promise<Finish | null> => parseFinish(await call(client, 'finish_swipe_run', { p_run: run }));

/** Leaves a round early (End game); never fails (a round is over after a minute anyway). */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_swipe_run', { p_run: run });
};

/** Makes a duel on a new deck; its id, today's duels for a student used up, or null. */
export const createDuel = (client: SupabaseClient): Promise<CreatedDuel> => createDuelWith(client, 'create_swipe_duel');

/** A duel for its page: a signed-in viewer who isn't a player of an open duel joins it on the way. */
export const loadDuel = async (client: SupabaseClient, id: string, signedIn: boolean): Promise<Read<SwipeDuel>> => {
  const duel = await readRecord(client, 'get_swipe_duel', { p_duel: id }, parseDuel);
  if (typeof duel === 'object' && duel.status === 'open' && duel.me === null && signedIn) return parseDuel(await call(client, 'join_swipe_duel', { p_duel: id })) ?? duel;
  return duel;
};

/** Starts (or picks up) the viewer's duel turn; null when they can't play. */
export const startTurn = async (client: SupabaseClient, id: string): Promise<SwipeRound | null> => parseRound(await call(client, 'start_swipe_duel_turn', { p_duel: id }));

/** Starts (or picks up) the viewer's turn in a class game; null when they can't play. */
export const startClassTurn = async (client: SupabaseClient, id: string): Promise<SwipeRound | null> => parseRound(await call(client, 'start_class_swipe_turn', { p_class: id }));
