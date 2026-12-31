import type { SupabaseClient } from '@supabase/supabase-js';
import { readRecord } from '../../../lib/readRecord';
import type { Read } from '../../../types/read';
import type { CreatedDuel } from '../../../types/duelLimit';
import { createDuelWith } from '../../../lib/duelLimit';
import { dailyLimitOf } from '../../../utils/duelLimit';
import type { FoundWord, DiceDuel, DiceRound, DuelPlayer, DuelSide, Finish, Rejection, WordReply } from '../types/dice';
import { TILES } from '../utils/grid';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const texts = (value: unknown): string[] | null => (Array.isArray(value) && value.every(isText) ? value : null);
const isTile = (value: unknown): boolean => typeof value === 'string' && /^([a-pr-z]|qu)$/.test(value);

/** A round from `start_dice_run` or `start_dice_duel_turn`; null when the reply isn't one. */
export const parseRound = (raw: unknown): DiceRound | null => {
  if (!isRecord(raw) || !isText(raw['run'])) return null;
  const tiles = raw['tiles'];
  const found = texts(raw['found']);
  const secondsLeft = count(raw['seconds_left']);
  const score = count(raw['score']);
  if (!Array.isArray(tiles) || tiles.length !== TILES || !tiles.every(isTile) || !found || secondsLeft === null || score === null) return null;
  return { run: raw['run'], tiles: tiles as string[], secondsLeft, found, score };
};

const REASONS: readonly Rejection[] = ['path', 'short', 'long', 'found', 'unknown', 'unchecked', 'fast', 'time'];

/** The answer to a word; null when the reply isn't one. */
export const parseWord = (raw: unknown): WordReply | null => {
  if (!isRecord(raw) || typeof raw['ok'] !== 'boolean') return null;
  const word = typeof raw['word'] === 'string' ? raw['word'] : '';
  if (raw['ok']) {
    const points = count(raw['points']);
    const score = count(raw['score']);
    return isText(word) && points !== null && score !== null ? { ok: true, word, points, score } : null;
  }
  const reason = REASONS.find((value) => value === raw['reason']);
  return reason ? { ok: false, word, reason } : null;
};

const parseFoundWord = (raw: unknown): FoundWord | null =>
  isRecord(raw) && isText(raw['word']) ? { word: raw['word'], uk: isText(raw['uk']) ? raw['uk'] : null } : null;

/** The end of a round from `finish_dice_run`; null when the reply isn't one. */
export const parseFinish = (raw: unknown): Finish | null => {
  if (!isRecord(raw)) return null;
  const score = count(raw['score']);
  const words = Array.isArray(raw['words']) ? raw['words'].map(parseFoundWord) : null;
  if (score === null || !words || words.some((word) => word === null)) return null;
  return { score, words: words as FoundWord[], counted: raw['counted'] === true, best: count(raw['best']) };
};

const parsePlayer = (raw: unknown): DuelPlayer | null => {
  if (!isRecord(raw)) return null;
  return { name: isText(raw['name']) ? raw['name'] : null, avatar: isText(raw['avatar']) ? raw['avatar'] : null, deleted: raw['deleted'] === true, guest: raw['guest'] === true };
};

const TURNS = ['none', 'ready', 'playing', 'done'] as const;
const parseSide = (raw: unknown): DuelSide | null => {
  if (!isRecord(raw) || !TURNS.includes(raw['turn'] as DuelSide['turn'])) return null;
  return { turn: raw['turn'] as DuelSide['turn'], score: count(raw['score']), words: count(raw['words']) };
};

const STATUSES = ['open', 'ready', 'done', 'expired'] as const;
const WINNERS = ['me', 'them', 'creator', 'opponent', 'draw'] as const;

/** A duel from `get_dice_duel`; null when there is no such duel or the reply isn't one. */
export const parseDuel = (raw: unknown): DiceDuel | null => {
  if (!isRecord(raw) || !isText(raw['id']) || !STATUSES.includes(raw['status'] as DiceDuel['status'])) return null;
  const me = raw['me'] === 'creator' || raw['me'] === 'opponent' ? raw['me'] : null;
  const sides = Array.isArray(raw['sides']) ? raw['sides'].map(parseSide) : null;
  return {
    id: raw['id'],
    status: raw['status'] as DiceDuel['status'],
    me,
    creator: parsePlayer(raw['creator']),
    opponent: parsePlayer(raw['opponent']),
    mine: parseSide(raw['mine']),
    theirs: parseSide(raw['theirs']),
    sides: sides && sides.length === 2 && sides[0] && sides[1] ? [sides[0], sides[1]] : null,
    winner: WINNERS.includes(raw['winner'] as DiceDuel['winner'] & string) ? (raw['winner'] as DiceDuel['winner']) : null,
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

/** Starts a round on a new board; null when the server can't. */
export const startRun = async (client: SupabaseClient): Promise<DiceRound | null> => parseRound(await call(client, 'start_dice_run'));

/** Sends a word drawn on the board (its tiles in order); null when the server didn't answer. */
export const submitWord = async (client: SupabaseClient, run: string, path: readonly number[]): Promise<WordReply | null> =>
  parseWord(await call(client, 'submit_dice_word', { p_run: run, p_path: path }));

/** The end of a round once its time is over (or after End game); null when it can't be read. */
export const finishRun = async (client: SupabaseClient, run: string): Promise<Finish | null> => parseFinish(await call(client, 'finish_dice_run', { p_run: run }));

/** Leaves a round early (End game); never fails (a round is over after 3 minutes anyway). */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_dice_run', { p_run: run });
};

/** Makes a duel on a new board; its id, today's duels for a student used up, or null. */
export const createDuel = (client: SupabaseClient): Promise<CreatedDuel> => createDuelWith(client, 'create_dice_duel');

/** A duel for its page: a signed-in viewer who isn't a player of an open duel joins it on the way. */
export const loadDuel = async (client: SupabaseClient, id: string, signedIn: boolean): Promise<Read<DiceDuel>> => {
  const duel = await readRecord(client, 'get_dice_duel', { p_duel: id }, parseDuel);
  if (typeof duel === 'object' && duel.status === 'open' && duel.me === null && signedIn) return parseDuel(await call(client, 'join_dice_duel', { p_duel: id })) ?? duel;
  return duel;
};

/** Starts (or picks up) the viewer's duel turn; null when they can't play. */
export const startTurn = async (client: SupabaseClient, id: string): Promise<DiceRound | null> => parseRound(await call(client, 'start_dice_duel_turn', { p_duel: id }));

/** Starts (or picks up) the viewer's turn in a class game; null when they can't play. */
export const startClassTurn = async (client: SupabaseClient, id: string): Promise<DiceRound | null> => parseRound(await call(client, 'start_class_dice_turn', { p_class: id }));
