import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { endRun, finishRun, sendGuess } from '../lib/guess';
import type { Guess, GuessFinish, GuessRound, WordBank } from '../types/guess';
import { dayNumber } from '../utils/daily';
import { localFinish, localReply, type LocalRound } from '../utils/local';
import { WORD_LENGTH } from '../utils/marks';
import { initialGuessState, reduceGuess } from '../utils/round';

/** Where the round is checked: a run on the server, or the bundled words in the browser (it counts nowhere). */
export type RoundSource = { kind: 'server'; client: SupabaseClient; round: GuessRound } | { kind: 'local'; bank: WordBank; round: LocalRound };

/**
 * One round's play: the letters typed, each try sent to the source (the server marks it; one at a time), and the end:
 * once the word is found, the sixth try is used or the player leaves, the word comes back with its meaning.
 */
export const useGuessRound = () => {
  const [state, dispatch] = useReducer(reduceGuess, initialGuessState);
  const [online, setOnline] = useState(false);
  const source = useRef<RoundSource | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);
  // The tries so far, for the browser's own check (local rounds).
  const tries = useRef<Guess[]>([]);

  useEffect(
    () => () => {
      request.current += 1;
    },
    [],
  );

  const finish = useCallback(async (ended: boolean) => {
    const current = source.current;
    if (!current) return;
    if (current.kind === 'local') {
      dispatch({ type: 'finished', finish: localFinish(current.round, tries.current, ended) });
      return;
    }
    const id = request.current;
    const result = await finishRun(current.client, current.round.run);
    if (id === request.current) dispatch({ type: 'finished', finish: result });
  }, []);

  const loading = useCallback(() => {
    request.current += 1;
    source.current = null;
    dispatch({ type: 'loading' });
  }, []);

  const begin = useCallback(
    (next: RoundSource) => {
      source.current = next;
      setOnline(next.kind === 'server');
      const round: GuessRound =
        next.kind === 'server'
          ? next.round
          : { run: 'local', daily: next.round.daily, number: next.round.daily === null ? null : dayNumber(next.round.daily), guesses: [], over: false, solved: false };
      tries.current = [...round.guesses];
      dispatch({ type: 'loaded', round });
      // An account's word of the day that is over already: straight to its end.
      if (round.over) void finish(false);
    },
    [finish],
  );

  /** Shows a result kept from before, with no round to play. */
  const show = useCallback((kept: GuessFinish) => {
    request.current += 1;
    source.current = null;
    dispatch({ type: 'shown', finish: kept });
  }, []);

  /** Leaves the round (End game): the server closes it, then the word comes back (the round doesn't count). */
  const end = useCallback(async () => {
    const current = source.current;
    if (!current) return;
    request.current += 1;
    dispatch({ type: 'end' });
    if (current.kind === 'server') await endRun(current.client, current.round.run);
    await finish(true);
  }, [finish]);

  /** Enter: the typed word goes to be marked. */
  const send = useCallback(async () => {
    const current = source.current;
    if (!current || state.phase !== 'playing' || state.checking) return;
    if (state.typed.length < WORD_LENGTH) {
      dispatch({ type: 'rejected', reason: 'short' });
      return;
    }
    const reply = current.kind === 'local' ? localReply(current.bank, current.round, tries.current, state.typed) : null;
    if (current.kind === 'local' && reply) {
      if (reply.ok) tries.current = [...tries.current, { word: reply.word, marks: reply.marks }];
      dispatch({ type: 'replied', reply });
      if (reply.ok && reply.over) await finish(false);
      return;
    }
    if (current.kind !== 'server') return;
    const id = request.current;
    dispatch({ type: 'sent' });
    const answer = await sendGuess(current.client, current.round.run, state.typed);
    if (id !== request.current) return;
    dispatch({ type: 'replied', reply: answer });
    if (answer?.ok && answer.over) await finish(false);
  }, [finish, state.checking, state.phase, state.typed]);

  return {
    state,
    /** Whether the round is checked by the server (and so may count), not played in the browser. */
    online,
    loading,
    begin,
    show,
    end: () => void end(),
    type: (letter: string) => dispatch({ type: 'type', letter: letter.toLowerCase() }),
    back: () => dispatch({ type: 'back' }),
    send: () => void send(),
  };
};

export type GuessRoundApi = ReturnType<typeof useGuessRound>;
