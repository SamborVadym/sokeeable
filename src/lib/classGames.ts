import type { SupabaseClient } from '@supabase/supabase-js';
import type { ClassGame, ClassGameEntry, ClassGameName, ClassSettings } from '../types/classGame';
import type { Read } from '../types/read';
import { parseClassGame, parseClassGames } from '../utils/classGame';
import { readRecord } from './readRecord';

const call = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

/** Makes a class game of a game (teachers only); its id, or null. */
export const createClassGame = async (client: SupabaseClient, game: ClassGameName, settings?: ClassSettings): Promise<string | null> => {
  const id = await call(client, 'create_class_game', settings ? { p_game: game, p_level: settings.level, p_lang: settings.lang } : { p_game: game });
  return typeof id === 'string' && id !== '' ? id : null;
};

/** A class game for its page: a signed-in viewer (or guest) who isn't in a joining class joins it on the way. */
export const loadClassGame = async (client: SupabaseClient, id: string, signedIn: boolean): Promise<Read<ClassGame>> => {
  const game = await readRecord(client, 'get_class_game', { p_class: id }, parseClassGame);
  if (typeof game === 'object' && game.status === 'lobby' && game.me === null && signedIn) return parseClassGame(await call(client, 'join_class_game', { p_class: id })) ?? game;
  return game;
};

/** The teacher's Start; the game read again, or null when it couldn't start. */
export const startClassGame = async (client: SupabaseClient, id: string): Promise<ClassGame | null> =>
  parseClassGame(await call(client, 'start_class_game', { p_class: id }));

/** The teacher's Play again once a game is over: the new class game's id (the same one if pressed twice), or null. */
export const replayClassGame = async (client: SupabaseClient, id: string): Promise<string | null> => {
  const next = await call(client, 'replay_class_game', { p_class: id });
  return typeof next === 'string' && next !== '' ? next : null;
};

/** The viewer's class games (made as a teacher or played as a student), newest first; null when they can't be read. */
export const fetchMyClassGames = async (client: SupabaseClient): Promise<ClassGameEntry[] | null> => parseClassGames(await call(client, 'my_class_games', { p_limit: 20 }));
