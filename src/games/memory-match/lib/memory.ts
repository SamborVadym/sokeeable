import type { SupabaseClient } from '@supabase/supabase-js';
import { readRecord } from '../../../lib/readRecord';
import type { Read } from '../../../types/read';
import type { CreatedDuel } from '../../../types/duelLimit';
import { createDuelWith } from '../../../lib/duelLimit';
import { dailyLimitOf } from '../../../utils/duelLimit';
import type { BoardLevel, CardFace, DuelPlayer, DuelSide, Finish, FlipReply, FoundCard, MemoryDuel, MemoryProgress, SecondLanguage, WordPair } from '../types/memory';
import { CARDS } from '../utils/board';
import { isSecondLanguage } from '../../../utils/secondLanguage';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const isCard = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < CARDS;

const parseFace = (raw: Record<string, unknown>): CardFace | null =>
  isText(raw['text']) && (raw['lang'] === 'en' || raw['lang'] === 'uk' || raw['lang'] === 'es') ? { text: raw['text'], lang: raw['lang'] } : null;

/** The server keeps the key `uk` for the translation, whatever the board's language. */
const parsePair = (raw: unknown): WordPair | null => (isRecord(raw) && isText(raw['en']) && isText(raw['uk']) ? { en: raw['en'], tr: raw['uk'] } : null);

const parseFinish = (raw: Record<string, unknown>): Finish | null => {
  const ms = count(raw['ms']);
  const pairs = Array.isArray(raw['pairs']) ? raw['pairs'].map(parsePair) : [];
  if (ms === null || pairs.length === 0 || pairs.some((pair) => pair === null)) return null;
  return { ms, paced: raw['paced'] === true, bestMs: count(raw['best_ms']), pairs: pairs as WordPair[] };
};

/** The server's answer to a flip; null when it isn't one (so a bad reply never breaks the board). */
export const parseFlip = (raw: unknown): FlipReply | null => {
  if (!isRecord(raw) || !isCard(raw['card']) || typeof raw['pair'] !== 'boolean') return null;
  const face = parseFace(raw);
  if (!face) return null;
  if (!raw['pair']) return { card: raw['card'], face, pair: false, match: false, done: false, finish: null };
  if (typeof raw['match'] !== 'boolean' || typeof raw['done'] !== 'boolean') return null;
  const finish = raw['done'] ? parseFinish(raw) : null;
  if (raw['done'] && !finish) return null;
  return { card: raw['card'], face, pair: true, match: raw['match'], done: raw['done'], finish };
};

const parseFound = (raw: unknown): FoundCard | null => {
  if (!isRecord(raw) || !isCard(raw['card'])) return null;
  const face = parseFace(raw);
  return face ? { card: raw['card'], face } : null;
};

/** The reply of `start_memory_duel_turn`: the run and the cards found before; null when it isn't one. */
export const parseTurn = (raw: unknown): { run: string; found: FoundCard[] } | null => {
  if (!isRecord(raw) || !isText(raw['run']) || !Array.isArray(raw['found'])) return null;
  const found = raw['found'].map(parseFound);
  return found.every((card) => card !== null) ? { run: raw['run'], found: found as FoundCard[] } : null;
};

const parsePlayer = (raw: unknown): DuelPlayer | null => {
  if (!isRecord(raw)) return null;
  return { name: isText(raw['name']) ? raw['name'] : null, avatar: isText(raw['avatar']) ? raw['avatar'] : null, deleted: raw['deleted'] === true, guest: raw['guest'] === true };
};

const TURNS = ['none', 'ready', 'playing', 'done'] as const;
const parseSide = (raw: unknown): DuelSide | null => {
  if (!isRecord(raw) || !TURNS.includes(raw['turn'] as DuelSide['turn'])) return null;
  return {
    turn: raw['turn'] as DuelSide['turn'],
    finished: typeof raw['finished'] === 'boolean' ? raw['finished'] : null,
    ms: count(raw['ms']),
    wrong: count(raw['wrong']),
  };
};

const STATUSES = ['open', 'ready', 'done', 'expired'] as const;
const WINNERS = ['me', 'them', 'creator', 'opponent', 'draw'] as const;

/** A duel from `get_memory_duel`; null when there is no such duel or the reply isn't one. */
export const parseDuel = (raw: unknown): MemoryDuel | null => {
  if (!isRecord(raw) || !isText(raw['id']) || !STATUSES.includes(raw['status'] as MemoryDuel['status'])) return null;
  const me = raw['me'] === 'creator' || raw['me'] === 'opponent' ? raw['me'] : null;
  const sides = Array.isArray(raw['sides']) ? raw['sides'].map(parseSide) : null;
  return {
    id: raw['id'],
    // Duels made before Spanish boards have no language: they are Ukrainian.
    lang: raw['lang'] === 'es' ? 'es' : 'uk',
    status: raw['status'] as MemoryDuel['status'],
    me,
    creator: parsePlayer(raw['creator']),
    opponent: parsePlayer(raw['opponent']),
    mine: parseSide(raw['mine']),
    theirs: parseSide(raw['theirs']),
    sides: sides && sides.length === 2 && sides[0] && sides[1] ? [sides[0], sides[1]] : null,
    winner: WINNERS.includes(raw['winner'] as MemoryDuel['winner'] & string) ? (raw['winner'] as MemoryDuel['winner']) : null,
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

/** Starts a board on the server in a second language; its id, or null when it can't. */
export const startRun = async (client: SupabaseClient, level: BoardLevel, lang: SecondLanguage): Promise<string | null> => {
  const id = await call(client, 'start_memory_run', { p_level: level, p_lang: lang });
  return isText(id) ? id : null;
};

/** Flips a card of a run; null when the server didn't answer. */
export const flipCard = async (client: SupabaseClient, run: string, card: number): Promise<FlipReply | null> =>
  parseFlip(await call(client, 'flip_memory_card', { p_run: run, p_card: card }));

/** Ends a run before the last pair (End game); never fails (a run left alone is over after 30 minutes anyway). */
export const endRun = async (client: SupabaseClient, run: string): Promise<void> => {
  await call(client, 'end_memory_run', { p_run: run });
};

/** Makes a duel on a new board in the creator's second language; its id, today's duels for a student used up, or null. */
export const createDuel = (client: SupabaseClient, level: BoardLevel, lang: SecondLanguage): Promise<CreatedDuel> =>
  createDuelWith(client, 'create_memory_duel', { p_level: level, p_lang: lang });

/** A duel as the viewer sees it; null when there is none or it couldn't be read. */
export const fetchDuel = async (client: SupabaseClient, id: string): Promise<MemoryDuel | null> => parseDuel(await call(client, 'get_memory_duel', { p_duel: id }));

/** Opens a duel signed in: the first player who isn't its creator joins it. */
export const joinDuel = async (client: SupabaseClient, id: string): Promise<MemoryDuel | null> => parseDuel(await call(client, 'join_memory_duel', { p_duel: id }));

/** A duel for its page: a signed-in viewer who isn't a player of an open duel joins it on the way. */
export const loadDuel = async (client: SupabaseClient, id: string, signedIn: boolean): Promise<Read<MemoryDuel>> => {
  const duel = await readRecord(client, 'get_memory_duel', { p_duel: id }, parseDuel);
  if (typeof duel === 'object' && duel.status === 'open' && duel.me === null && signedIn) return (await joinDuel(client, id)) ?? duel;
  return duel;
};

/** Starts (or picks up) the viewer's turn; null when they can't play. */
export const startTurn = async (client: SupabaseClient, id: string): Promise<{ run: string; found: FoundCard[] } | null> =>
  parseTurn(await call(client, 'start_memory_duel_turn', { p_duel: id }));

/** The server's achievement counts; null when they can't be read. */
export const parseProgress = (raw: unknown): MemoryProgress | null => {
  if (!isRecord(raw)) return null;
  const boards = count(raw['boards']);
  const clean = count(raw['clean']);
  const duelWins = count(raw['duel_wins']);
  const fastestMs = raw['fastest_ms'] === null ? null : count(raw['fastest_ms']);
  if (boards === null || clean === null || duelWins === null || (fastestMs === null && raw['fastest_ms'] !== null)) return null;
  return { boards, clean, fastestMs, duelWins };
};

/** The signed-in player's achievement counts (`memory_progress`); null signed out or when they can't be read. */
export const fetchProgress = async (client: SupabaseClient): Promise<MemoryProgress | null> => parseProgress(await call(client, 'memory_progress'));

/** Starts (or picks up) the viewer's turn in a class game, on the class's board in its language; null when they can't. */
export const startClassTurn = async (client: SupabaseClient, id: string): Promise<{ run: string; found: FoundCard[]; lang: SecondLanguage } | null> => {
  const raw = await call(client, 'start_class_memory_turn', { p_class: id });
  const turn = parseTurn(raw);
  return turn ? { ...turn, lang: isRecord(raw) && isSecondLanguage(raw['lang']) ? raw['lang'] : 'uk' } : null;
};
