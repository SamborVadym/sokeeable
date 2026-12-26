import type { SupabaseClient } from '@supabase/supabase-js';
import type { CheckedReply, CheckedResult, CheckedSource, CheckedStart } from '../types/checked';
import { startClassTurn, startDuelTurn } from './duels';
import { parseCheckedReply, parseCheckedResult, parseCheckedStart } from '../utils/checked';

const call = async (client: SupabaseClient, name: string, args?: Record<string, unknown>): Promise<unknown> => {
  try {
    const { data, error } = await client.rpc(name, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

/** Today's daily challenge (or the attempt still running); null when it can't be started. */
export const startDaily = async (client: SupabaseClient): Promise<CheckedStart | null> =>
  parseCheckedStart(await call(client, 'start_daily'));

/** Asks the database about one typed word. */
export const submitWord = async (client: SupabaseClient, session: string, word: string): Promise<CheckedReply> =>
  parseCheckedReply(await call(client, 'submit_word', { p_session: session, p_word: word }));

/** Ends the round on the database and gets every answer; null when it can't be reached. */
export const finishSession = async (client: SupabaseClient, session: string): Promise<CheckedResult | null> =>
  parseCheckedResult(await call(client, 'finish_session', { p_session: session }));

export const checkedSource = (client: SupabaseClient): CheckedSource => ({
  startDaily: () => startDaily(client),
  startDuel: (duel) => startDuelTurn(client, duel),
  startClass: (classId) => startClassTurn(client, classId),
  submit: (session, word) => submitWord(client, session, word),
  finish: (session) => finishSession(client, session),
});
