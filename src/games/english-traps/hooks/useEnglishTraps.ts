import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { explainsTrapsInEnglish } from '../../../utils/learner';
import { useSupabase } from '../../../hooks/useSupabase';
import { toSeed } from '../../../utils/seededRandom';
import { answerTrap, endRun, localTraps, nextTraps, startRun } from '../lib/traps';
import type { Trap, TrapQuestion } from '../types/traps';
import { useI18n } from './useI18n';
import { initialTrapsState, isChecking, isFinished, presentTrap, reduceTraps, revealLocally, summarizeTraps, TRAP_COUNT } from '../utils/traps';

/** The server takes an answer only a second after the trap was handed out (or the last answer). */
const MIN_GAP_MS = 1100;

const wait = (ms: number) => new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; traps: Map<string, Trap> };

/**
 * English Traps: rounds of 10, answers checked by the server in a run that lasts while the player stays (the streak
 * carries from round to round), or by the browser with the bundled traps when the server can't be used. Leaving ends
 * the run.
 */
export const useEnglishTraps = () => {
  const client = useSupabase();
  const { language } = useI18n();
  const level = usePlayLevel();
  const [state, dispatch] = useReducer(reduceTraps, initialTrapsState);
  const source = useRef<Source | null>(null);
  const touched = useRef(0);
  const request = useRef(0);

  // Leaving ends the run (the next visit starts over), and a late reply must not change anything.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const serverRound = useCallback(async (): Promise<TrapQuestion[] | null> => {
    if (!client) return null;
    const current = source.current;
    if (current?.kind === 'server') {
      const traps = await nextTraps(client, current.run, TRAP_COUNT, level);
      if (traps) return traps;
    }
    // No run yet, or it went quiet for too long: a new run (and a new streak).
    const run = await startRun(client);
    const traps = run ? await nextTraps(client, run, TRAP_COUNT, level) : null;
    if (!run || !traps) return null;
    if (current) dispatch({ type: 'restart' });
    source.current = { kind: 'server', client, run };
    return traps;
  }, [client, level]);

  const start = useCallback(async () => {
    request.current += 1;
    const id = request.current;
    dispatch({ type: 'loading' });
    let traps: readonly TrapQuestion[] | null = source.current?.kind === 'local' ? null : await serverRound();
    if (!traps) {
      const local = localTraps(TRAP_COUNT, Math.random);
      source.current = { kind: 'local', traps: new Map(local.map((trap) => [trap.id, trap])) };
      traps = local;
    }
    touched.current = Date.now();
    if (id === request.current) dispatch({ type: 'loaded', traps, seed: toSeed(Math.random()) });
  }, [serverRound]);

  const finished = isFinished(state);
  const reveal = state.reveals[state.step] ?? null;
  const presented = useMemo(() => {
    const trap = state.traps[state.step];
    return state.phase === 'playing' && trap ? presentTrap(trap, state.seed, state.step, reveal) : null;
  }, [state.phase, state.traps, state.seed, state.step, reveal]);
  const summary = useMemo(() => (finished ? summarizeTraps(state) : null), [finished, state]);

  const pick = useCallback(
    async (index: number) => {
      const current = source.current;
      const option = presented?.options[index];
      if (!current || !presented || option === undefined || isChecking(state)) return;
      dispatch({ type: 'pick', index });
      if (current.kind === 'local') {
        const trap = current.traps.get(presented.trap.id) as Trap;
        dispatch({ type: 'revealed', reveal: revealLocally(trap, option, state.streak, state.best) });
        return;
      }
      const id = request.current;
      await wait(Math.max(0, touched.current + MIN_GAP_MS - Date.now()));
      const result = await answerTrap(current.client, current.run, presented.trap.id, option);
      touched.current = Date.now();
      if (id !== request.current) return;
      dispatch(result ? { type: 'revealed', reveal: result } : { type: 'failed' });
    },
    [presented, state],
  );

  /** End game: the run stops on the server (the next round starts a new one) and the end screen shows what was answered. */
  const endRound = useCallback(() => {
    request.current += 1;
    const current = source.current;
    if (current?.kind === 'server') {
      void endRun(current.client, current.run);
      source.current = null;
    }
    dispatch({ type: 'end' });
  }, []);

  return {
    phase: state.phase,
    step: state.step,
    total: state.traps.length || TRAP_COUNT,
    presented,
    picked: state.picks[state.step] ?? null,
    checking: isChecking(state),
    failed: state.failed,
    streak: state.streak,
    best: state.best,
    summary,
    /** English in the English interface and above pre-intermediate (signed out too), else Ukrainian. */
    inEnglish: explainsTrapsInEnglish(level, language),
    /** "End game": asks, then stops the run and shows the end screen (the round doesn't count). */
    end: useEndGame(endRound),
    start: () => void start(),
    pick: (index: number) => void pick(index),
    next: () => dispatch({ type: 'next' }),
  };
};
