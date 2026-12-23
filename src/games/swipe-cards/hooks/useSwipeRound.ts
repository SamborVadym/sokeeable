import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { answerCard, endRun, finishRun } from '../lib/swipe';
import type { Card, Finish, SwipeRound } from '../types/swipe';
import { isTrue, localFinish, ROUND_SECONDS, type LocalAnswer } from '../utils/deck';
import { initialSwipeState, isOver, msLeft, reduceSwipe } from '../utils/round';

/**
 * Where the round is checked: a run on the server, or the browser (it counts nowhere). `bank` is each word's own
 * definition, so an answer shows at once whether it was right.
 */
export type RoundSource =
  | { kind: 'server'; client: SupabaseClient; round: SwipeRound; bank: ReadonlyMap<string, string> }
  | { kind: 'local'; cards: Card[]; bank: ReadonlyMap<string, string> };

/** The clock is read ten times a second. */
const TICK_MS = 100;
/** The result of a round is asked for again a few times when the server isn't ready yet (its clock may run a little behind). */
const FINISH_TRIES = 3;
const FINISH_WAIT_MS = 1500;

const pause = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * One round's play, whatever it is for (a solo round or a duel turn): the cards, the answers (shown at once from the
 * bundled bank and sent to the server one after another, in order), the clock (3 seconds less after a wrong answer),
 * and the end: when the time or the deck is over, the result comes back with the mistakes.
 */
export const useSwipeRound = () => {
  const [state, dispatch] = useReducer(reduceSwipe, initialSwipeState);
  const [now, setNow] = useState(() => Date.now());
  const [online, setOnline] = useState(false);
  const source = useRef<RoundSource | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);
  // The card on top, kept here too so quick answers (two keys between renders) each take the next card.
  const next = useRef(0);
  // An answer the bank couldn't check is waiting for the server; no other card is answered meanwhile.
  const waiting = useRef(false);
  // Answers go to the server one at a time, in order; this resolves once those sent so far are in.
  const queue = useRef<Promise<void>>(Promise.resolve());
  // The answers of a round played in the browser.
  const local = useRef<LocalAnswer[]>([]);

  useEffect(
    () => () => {
      request.current += 1;
      source.current = null;
    },
    [],
  );

  const playing = state.phase === 'playing';
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [playing]);

  const over = isOver(state, now);
  const finish = useCallback(async () => {
    const current = source.current;
    if (!current) return;
    const id = request.current;
    if (current.kind === 'local') {
      dispatch({ type: 'finished', finish: localFinish(local.current, current.bank) });
      return;
    }
    await queue.current;
    let result: Finish | null = null;
    for (let tries = 0; tries < FINISH_TRIES && !result; tries += 1) {
      if (tries > 0) await pause(FINISH_WAIT_MS);
      if (id !== request.current) return;
      result = await finishRun(current.client, current.round.run);
    }
    if (id === request.current) dispatch({ type: 'finished', finish: result });
  }, []);

  // The time (or the deck) is over: the round ends once every answer is in, and its result comes back.
  useEffect(() => {
    if (!playing || !over) return;
    dispatch({ type: 'timeUp' });
    void finish();
  }, [finish, over, playing]);

  const loading = useCallback(() => {
    request.current += 1;
    source.current = null;
    dispatch({ type: 'loading' });
  }, []);

  const begin = useCallback((nextSource: RoundSource) => {
    source.current = nextSource;
    setOnline(nextSource.kind === 'server');
    const round: SwipeRound =
      nextSource.kind === 'server' ? nextSource.round : { run: 'local', cards: nextSource.cards, answered: 0, correct: 0, wrong: 0, msLeft: ROUND_SECONDS * 1000 };
    local.current = [];
    next.current = round.answered;
    waiting.current = false;
    queue.current = Promise.resolve();
    const at = Date.now();
    setNow(at);
    dispatch({ type: 'loaded', round, now: at });
  }, []);

  const fail = useCallback(() => dispatch({ type: 'failed' }), []);
  const reset = useCallback(() => {
    request.current += 1;
    source.current = null;
    dispatch({ type: 'reset' });
  }, []);

  /** Leaves the round (End game): the answers on their way go in, the server closes it, then the result comes back (it doesn't count). */
  const end = useCallback(async () => {
    const current = source.current;
    request.current += 1;
    dispatch({ type: 'end' });
    if (!current) return;
    const id = request.current;
    if (current.kind === 'local') {
      dispatch({ type: 'endedWith', finish: localFinish(local.current, current.bank) });
      return;
    }
    await queue.current;
    await endRun(current.client, current.round.run);
    const result = await finishRun(current.client, current.round.run);
    if (id === request.current) dispatch({ type: 'endedWith', finish: result });
  }, []);

  /** An answer to the card on top: true = "the definition matches the word". */
  const answer = useCallback(
    (yes: boolean) => {
      const current = source.current;
      const index = next.current;
      if (!current || !playing || over || waiting.current || index >= state.cards.length) return;
      const card = state.cards[index] as Card;
      next.current = index + 1;
      const truth = isTrue(current.bank, card);
      if (current.kind === 'local') {
        const right = truth === yes;
        local.current.push({ card, yes, right });
        dispatch({ type: 'answered', yes, right });
        return;
      }
      if (truth !== null) dispatch({ type: 'answered', yes, right: truth === yes });
      else waiting.current = true;
      queue.current = queue.current.then(async () => {
        if (source.current !== current) return;
        const reply = await answerCard(current.client, current.round.run, index, yes);
        if (source.current !== current) return;
        // Lost on the way (or out of order): the round can't go on. An answer just too late simply doesn't count.
        if (!reply || (!reply.ok && reply.reason === 'order')) {
          dispatch({ type: 'failed' });
          return;
        }
        if (truth === null) {
          waiting.current = false;
          if (reply.ok) dispatch({ type: 'answered', yes, right: reply.right });
        }
      });
    },
    [over, playing, state.cards],
  );

  return {
    state,
    /** Seconds left on the clock, rounded up. */
    secondsLeft: Math.ceil(msLeft(state, now) / 1000),
    /** Whether the round is checked by the server (and so may count), not played in the browser. */
    online,
    loading,
    begin,
    fail,
    reset,
    /** Resolves once the server has closed the round: a duel page is read again only then. */
    end,
    answer,
  };
};

export type SwipeRoundApi = ReturnType<typeof useSwipeRound>;
