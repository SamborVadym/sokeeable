import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadBank } from '../data/puzzles';
import { endRun, sendForms, startRun } from '../lib/verbs';
import type { Mode } from '../types/verbs';
import { currentId, localReply, localRound, localStart, type LocalRound } from '../utils/local';
import { isFull } from '../utils/placing';
import { RECENT_KEY, initialRound, reduceRound } from '../utils/round';
import { useVerbSettings } from './useVerbSettings';

type Source = { kind: 'server'; client: SupabaseClient; run: string; ids: string[] } | { kind: 'local'; round: LocalRound };

/**
 * Verb Shuffle: five puzzles, each three sentences and the forms of one verb; the player taps a form and then a gap (or
 * the other way round), then checks the three together and sees why each form fits. Rounds come from the server
 * (checked there; a finished round counts for the league and badges when signed in) or from the bundled bank when there
 * is no server. End game closes the round (it doesn't count) and shows what was answered; leaving the page ends it too.
 */
export const useVerbShuffle = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const { mode, pickMode } = useVerbSettings();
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

  const start = useCallback(
    async (chosen: Mode) => {
      request.current += 1;
      const id = request.current;
      source.current = null;
      dispatch({ type: 'loading', mode: chosen });
      const recent = readRecent(RECENT_KEY);
      const run = client ? await startRun(client, chosen, recent) : null;
      if (id !== request.current) return;
      if (client && run) {
        source.current = { kind: 'server', client, run: run.run, ids: [] };
        setOnline(true);
        dispatch({ type: 'loaded', start: run });
        return;
      }
      const bank = await loadBank();
      if (id !== request.current) return;
      const round = localRound(bank, chosen, recent, Math.random);
      source.current = { kind: 'local', round };
      setOnline(false);
      dispatch({ type: 'loaded', start: localStart(round) });
    },
    [client],
  );

  /** A server call that failed ends the round with the connection message. */
  const lost = useCallback(() => {
    source.current = null;
    dispatch({ type: 'failed' });
  }, []);

  const check = useCallback(async () => {
    const current = source.current;
    const { puzzle, placing } = state;
    if (!current || !puzzle || state.phase !== 'playing' || state.checking || state.reply || !isFull(placing)) return;
    const forms = placing.placed as string[];
    dispatch({ type: 'checking' });
    let reply;
    if (current.kind === 'local') {
      // The tab remembers the puzzle (its id), so the next round starts with fresh ones.
      rememberRecent(RECENT_KEY, [currentId(current.round)]);
      reply = localReply(current.round, forms);
    } else {
      const id = request.current;
      reply = await sendForms(current.client, current.run, forms);
      if (id !== request.current) return;
      if (!reply) return lost();
      rememberRecent(RECENT_KEY, [`${puzzle.mode}-${puzzle.verb}`]);
    }
    // A round that is over needs no closing when the player leaves.
    if (reply.over) source.current = null;
    dispatch({ type: 'replied', reply });
  }, [state, lost]);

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
    /** The mode picked on the start screen (or the one the level gives). */
    mode,
    pickMode,
    /** "End game": asks first, then closes the round and shows what was answered. */
    end: useEndGame(leave),
    start: () => void start(mode),
    /** The same mode again (the end screen's Play again). */
    replay: () => void start(state.mode),
    tapForm: (form: string) => dispatch({ type: 'tapForm', form }),
    tapGap: (index: number) => dispatch({ type: 'tapGap', index }),
    check: () => void check(),
    next: () => dispatch({ type: 'next' }),
  };
};

export type VerbGame = ReturnType<typeof useVerbShuffle>;
