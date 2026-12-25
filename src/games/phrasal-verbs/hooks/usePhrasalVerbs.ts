import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadItems } from '../data/items';
import { endRun, sendAnswer, startRun } from '../lib/phrasal';
import { tierOf } from '../utils/level';
import { localReply, localRound, localStart, type LocalRound } from '../utils/local';
import { RECENT_KEY, initialRound, reduceRound } from '../utils/round';

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; round: LocalRound };

/**
 * A round of Phrasal Verbs: ten sentences at the player's level, each with a gap and four options, from the server
 * (checked there; a finished round counts for the league and badges when signed in) or from the bundled bank when there
 * is no server. One pick per sentence, then the right answer, the whole phrasal verb and its meaning. End game closes the
 * round (it doesn't count) and shows what was answered; leaving the page ends it too.
 */
export const usePhrasalVerbs = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const [state, dispatch] = useReducer(reduceRound, initialRound);
  const [online, setOnline] = useState(false);
  const source = useRef<Source | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);

  // Leaving ends the round on the server.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    source.current = null;
    dispatch({ type: 'loading' });
    const recent = readRecent(RECENT_KEY);
    const run = client ? await startRun(client, level, recent) : null;
    if (id !== request.current) return;
    if (client && run) {
      source.current = { kind: 'server', client, run: run.run };
      setOnline(true);
      dispatch({ type: 'loaded', start: run });
      return;
    }
    const bank = await loadItems();
    if (id !== request.current) return;
    const round = localRound(bank, tierOf(level), recent, Math.random);
    source.current = { kind: 'local', round };
    setOnline(false);
    dispatch({ type: 'loaded', start: localStart(round) });
  }, [client, level]);

  const pick = useCallback(
    async (option: string) => {
      const current = source.current;
      const sentence = state.item?.sentence;
      if (!current || !sentence || state.phase !== 'playing' || state.reply || state.picked !== null) return;
      dispatch({ type: 'checking', picked: option });
      let reply;
      if (current.kind === 'local') {
        reply = localReply(current.round, option);
      } else {
        const id = request.current;
        reply = await sendAnswer(current.client, current.run, option);
        if (id !== request.current) return;
        if (!reply) {
          source.current = null;
          dispatch({ type: 'failed' });
          return;
        }
      }
      rememberRecent(RECENT_KEY, [sentence]);
      // A round that is over needs no closing when the player leaves.
      if (reply.over) source.current = null;
      dispatch({ type: 'replied', reply });
    },
    [state.item, state.phase, state.picked, state.reply],
  );

  /** End game: the server closes the round (it doesn't count), and the end screen shows what was answered. */
  const leave = useCallback(() => {
    const current = source.current;
    request.current += 1;
    source.current = null;
    if (current?.kind === 'server') void endRun(current.client, current.run);
    dispatch({ type: 'ended' });
  }, []);

  return {
    state,
    signedIn,
    /** Whether the round is checked by the server (and so may count), not played in the browser. */
    online,
    /** "End game": asks first, then closes the round and shows what was answered. */
    end: useEndGame(leave),
    start: () => void start(),
    pick: (option: string) => void pick(option),
    next: () => dispatch({ type: 'next' }),
  };
};

export type PhrasalGame = ReturnType<typeof usePhrasalVerbs>;
