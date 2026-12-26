import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadPuzzles } from '../data/puzzles';
import { endRun, sendGuess, startRun } from '../lib/groups';
import { tierOf } from '../utils/level';
import { localGuess, localRound, localStart, type LocalRound } from '../utils/local';
import { motionAllowed } from '../../../utils/motion';
import { GATHER_MS, HOP_MS, MERGE_MS, SHAKE_MS, initialRound, reduceRound } from '../utils/round';
import { RECENT_KEY } from '../utils/settings';
import { useGroupSettings } from './useGroupSettings';

/** Waits `ms` milliseconds. */
const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; round: LocalRound };

/**
 * A round of Word Groups: a puzzle at the player's level, 3 groups of 3 words or 4 of 4, from the server (checked there;
 * a finished round counts for the league and badges when signed in) or from the bundled bank when there is no server.
 * The player picks words and checks them as a group; four mistakes end the round. End game closes it (it doesn't count)
 * and shows what was found; leaving the page ends it too.
 */
export const useWordGroups = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const { settings, pickSize } = useGroupSettings();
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
    const run = client ? await startRun(client, settings.size, level, recent) : null;
    if (id !== request.current) return;
    if (client && run) {
      source.current = { kind: 'server', client, run: run.run };
      setOnline(true);
      dispatch({ type: 'loaded', start: run });
      return;
    }
    const bank = await loadPuzzles();
    if (id !== request.current) return;
    const round = localRound(bank, tierOf(level), settings.size, recent, Math.random);
    rememberRecent(RECENT_KEY, [round.puzzle]);
    source.current = { kind: 'local', round };
    setOnline(false);
    dispatch({ type: 'loaded', start: localStart(round) });
  }, [client, level, settings.size]);

  const check = useCallback(async () => {
    const current = source.current;
    if (!current || state.phase !== 'playing' || state.over || state.checking || state.selected.length !== state.size) return;
    dispatch({ type: 'checking' });
    let reply;
    if (current.kind === 'local') {
      reply = localGuess(current.round, state.selected);
    } else {
      const id = request.current;
      reply = await sendGuess(current.client, current.run, state.selected);
      if (id !== request.current) return;
      if (!reply) {
        source.current = null;
        dispatch({ type: 'failed' });
        return;
      }
    }
    // A round that is over needs no closing when the player leaves.
    if (reply.over) source.current = null;
    if (reply.verdict === 'right' && motionAllowed()) {
      // The group's tiles hop one after another, slide together into the top row and merge into the group's bar.
      const id = request.current;
      const steps = [
        { action: { type: 'motion', motion: 'hop' }, ms: HOP_MS },
        { action: { type: 'gather' }, ms: GATHER_MS },
        { action: { type: 'motion', motion: 'merge' }, ms: MERGE_MS },
      ] as const;
      for (const step of steps) {
        dispatch(step.action);
        await wait(step.ms);
        if (id !== request.current) return;
      }
    }
    dispatch({ type: 'replied', reply });
  }, [state.checking, state.over, state.phase, state.selected, state.size]);

  // A shake after a mistake plays once, so the next one can play again.
  useEffect(() => {
    if (state.motion !== 'shake') return undefined;
    const timer = setTimeout(() => dispatch({ type: 'motion', motion: null }), SHAKE_MS);
    return () => clearTimeout(timer);
  }, [state.motion]);

  /** End game: the server closes the round (it doesn't count), and the end screen shows what was found. */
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
    size: settings.size,
    pickSize,
    /** "End game": asks first, then closes the round and shows what was found. */
    end: useEndGame(leave),
    start: () => void start(),
    toggle: (word: string) => dispatch({ type: 'toggle', word }),
    clear: () => dispatch({ type: 'clear' }),
    shuffle: () => dispatch({ type: 'shuffle', random: Math.random }),
    check: () => void check(),
    finish: () => dispatch({ type: 'finish' }),
  };
};

export type WordGroupsGame = ReturnType<typeof useWordGroups>;
