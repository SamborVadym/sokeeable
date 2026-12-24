import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { endRun, flipCard } from '../lib/memory';
import type { FoundCard, LocalBoard, SecondLanguage } from '../types/memory';
import { canFlip, elapsedMs, initialMemoryState, localFlip, MISMATCH_MS, reduceMemory } from '../utils/board';

/** Where the cards come from: a run on the server (each card's text arrives when it is flipped) or a board in the browser. */
export type BoardSource = { kind: 'server'; client: SupabaseClient; run: string; lang: SecondLanguage } | { kind: 'local'; board: LocalBoard };

/** The clock ticks ten times a second while it runs. */
const TICK_MS = 100;

/**
 * One board's play, whatever the board is for (a solo round or a duel turn): flips go to the source one at a time, two
 * cards that don't match turn back after a moment (or at the next tap), and the clock runs from the first flip to the
 * last pair. The time shown at the end is the server's when there is one.
 */
export const useMemoryBoard = () => {
  const [state, dispatch] = useReducer(reduceMemory, initialMemoryState);
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(false);
  const [lang, setLang] = useState<SecondLanguage>('uk');
  const source = useRef<BoardSource | null>(null);
  const request = useRef(0);

  // A reply that comes after leaving, or after a new board started, must change nothing.
  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  const running = state.phase === 'playing' && state.startedAt !== null;
  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [running]);

  const [first, second] = state.open;
  useEffect(() => {
    if (first === undefined || second === undefined) return undefined;
    const timer = setTimeout(() => dispatch({ type: 'hide', cards: [first, second] }), MISMATCH_MS);
    return () => clearTimeout(timer);
  }, [first, second]);

  const loading = useCallback(() => {
    request.current += 1;
    source.current = null;
    dispatch({ type: 'loading' });
  }, []);

  const begin = useCallback((next: BoardSource, found: readonly FoundCard[] = []) => {
    source.current = next;
    setOnline(next.kind === 'server');
    setLang(next.kind === 'server' ? next.lang : next.board.lang);
    const at = Date.now();
    setNow(at);
    dispatch({ type: 'loaded', found, now: at });
  }, []);

  const fail = useCallback(() => dispatch({ type: 'failed' }), []);
  const reset = useCallback(() => {
    request.current += 1;
    source.current = null;
    dispatch({ type: 'reset' });
  }, []);

  /** Leaves the board (End game): the server closes the run (done when it has), and an answer still on its way changes nothing. */
  const end = useCallback(async () => {
    const current = source.current;
    request.current += 1;
    source.current = null;
    dispatch({ type: 'end', now: Date.now() });
    if (current?.kind === 'server') await endRun(current.client, current.run);
  }, []);

  const flip = useCallback(
    async (card: number) => {
      const current = source.current;
      if (!current || !canFlip(state, card)) return;
      const at = Date.now();
      const action = { type: 'flip', card, now: at } as const;
      dispatch(action);
      if (current.kind === 'local') {
        dispatch({ type: 'flipped', reply: localFlip(current.board, reduceMemory(state, action), card, at), now: at });
        return;
      }
      const id = request.current;
      const reply = await flipCard(current.client, current.run, card);
      if (id !== request.current) return;
      dispatch(reply ? { type: 'flipped', reply, now: Date.now() } : { type: 'failed' });
    },
    [state],
  );

  return {
    state,
    /** The time on the clock; at the end, the server's time when it has one. */
    elapsedMs: state.finish ? state.finish.ms : elapsedMs(state, now),
    /** Whether the board is checked by the server (and so may count), not played in the browser. */
    online,
    /** The second language of the board being played (or the last one). */
    lang,
    loading,
    begin,
    fail,
    reset,
    end,
    flip: (card: number) => void flip(card),
  };
};

export type MemoryBoardApi = ReturnType<typeof useMemoryBoard>;
