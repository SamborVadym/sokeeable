import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { endRun, finishRun, submitWord } from '../lib/dice';
import type { DiceRound } from '../types/dice';
import { MIN_LETTERS, wordOf } from '../utils/grid';
import { initialDiceState, localFinish, localReply, reduceDice, secondsLeft, type LocalRound } from '../utils/round';
import { dropLast, pickTile, typeLetter } from '../utils/selection';

/** Where the round is checked: a run on the server, or the bundled dictionary in the browser (it counts nowhere). */
export type RoundSource = { kind: 'server'; client: SupabaseClient; round: DiceRound } | { kind: 'local'; round: LocalRound };

/** The clock is read four times a second. */
const TICK_MS = 250;

/**
 * One round's play, whatever it is for (a solo round or a duel turn): the tiles picked so far, words sent to the
 * source (the server checks each one; several can be on their way), the clock from the server's deadline, and the
 * end: when the time is over the round's words come back with their translations.
 */
export const useDiceRound = () => {
  const [state, dispatch] = useReducer(reduceDice, initialDiceState);
  const [path, setPath] = useState<number[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(false);
  const source = useRef<RoundSource | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);
  // The words found and the score, for the browser's own check (local rounds).
  const local = useRef<{ found: string[]; score: number }>({ found: [], score: 0 });
  // Resolves once every word sent so far has been answered: the end of a round waits for it, so none is missing.
  const sending = useRef<Promise<unknown>>(Promise.resolve());

  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  const playing = state.phase === 'playing';
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [playing]);

  const left = secondsLeft(state, now);
  const finish = useCallback(async () => {
    const current = source.current;
    if (!current) return;
    const id = request.current;
    if (current.kind === 'local') {
      dispatch({ type: 'finished', finish: localFinish(local.current.found, local.current.score) });
      return;
    }
    await sending.current;
    const result = await finishRun(current.client, current.round.run);
    if (id === request.current) dispatch({ type: 'finished', finish: result });
  }, []);

  // Time's up: the round ends and its words come back.
  useEffect(() => {
    if (!playing || left > 0) return;
    dispatch({ type: 'timeUp' });
    void finish();
  }, [finish, left, playing]);

  const loading = useCallback(() => {
    request.current += 1;
    source.current = null;
    setPath([]);
    dispatch({ type: 'loading' });
  }, []);

  const begin = useCallback((next: RoundSource) => {
    source.current = next;
    setOnline(next.kind === 'server');
    const round: DiceRound = next.kind === 'server' ? next.round : { run: 'local', tiles: [...next.round.tiles], secondsLeft: 180, found: [], score: 0 };
    local.current = { found: [...round.found], score: round.score };
    sending.current = Promise.resolve();
    const at = Date.now();
    setNow(at);
    setPath([]);
    dispatch({ type: 'loaded', round, now: at });
  }, []);

  const fail = useCallback(() => dispatch({ type: 'failed' }), []);
  const reset = useCallback(() => {
    request.current += 1;
    source.current = null;
    setPath([]);
    dispatch({ type: 'reset' });
  }, []);

  /** Leaves the round (End game): the server closes it, then the words found so far come back (it doesn't count). */
  const end = useCallback(async () => {
    const current = source.current;
    request.current += 1;
    setPath([]);
    dispatch({ type: 'end' });
    if (!current) return;
    const id = request.current;
    if (current.kind === 'local') {
      dispatch({ type: 'endedWith', finish: localFinish(local.current.found, local.current.score) });
      return;
    }
    await sending.current;
    await endRun(current.client, current.round.run);
    const result = await finishRun(current.client, current.round.run);
    if (id === request.current) dispatch({ type: 'endedWith', finish: result });
  }, []);

  /** Enter: the picked tiles go to be checked, and the tray is cleared for the next word. */
  const send = useCallback(async () => {
    const current = source.current;
    if (!current || state.phase !== 'playing' || path.length === 0) return;
    const sent = path;
    setPath([]);
    const word = wordOf(state.tiles, sent);
    // Answered at once, without the server: too short, or found already.
    if (word.length < MIN_LETTERS) {
      dispatch({ type: 'replied', reply: { ok: false, word, reason: 'short' } });
      return;
    }
    if (state.found.includes(word)) {
      dispatch({ type: 'replied', reply: { ok: false, word, reason: 'found' } });
      return;
    }
    if (current.kind === 'local') {
      const reply = localReply(current.round, local.current.found, local.current.score, sent);
      if (reply.ok) local.current = { found: [...local.current.found, reply.word], score: reply.score };
      dispatch({ type: 'replied', reply });
      return;
    }
    const id = request.current;
    dispatch({ type: 'sent' });
    const answered = submitWord(current.client, current.round.run, sent);
    sending.current = Promise.all([sending.current, answered]);
    const reply = await answered;
    if (id === request.current) dispatch({ type: 'replied', reply });
  }, [path, state.found, state.phase, state.tiles]);

  const canEdit = state.phase === 'playing';
  // The tray empties when the round stops (time up, End game), so a half-made word is never shown on the end screen.
  const tray = canEdit ? path : [];
  return {
    state,
    path: tray,
    /** The word in the tray. */
    word: wordOf(state.tiles, tray),
    secondsLeft: left,
    /** Whether the round is checked by the server (and so may count), not played in the browser. */
    online,
    loading,
    begin,
    fail,
    reset,
    /** Resolves once the server has closed the round: a duel page is read again only then. */
    end,
    pick: (tile: number) => canEdit && setPath((current) => pickTile(state.tiles, current, tile)),
    type: (letter: string) => canEdit && setPath((current) => typeLetter(state.tiles, current, letter)),
    back: () => setPath(dropLast),
    clear: () => setPath([]),
    send: () => void send(),
  };
};

export type DiceRoundApi = ReturnType<typeof useDiceRound>;
