import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadItems } from '../data/items';
import { endRun, sendAnswer, sendMeaning, startRun } from '../lib/tense';
import type { RoundLesson, Tense } from '../types/tense';
import { localMeaning, localReply, localRound, localStart, type LocalRound } from '../utils/local';
import { RECENT_KEY, initialRound, reduceRound } from '../utils/round';

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; round: LocalRound };

/**
 * Tense Detective: pick a lesson, read its explanation, then ten situations. For each one the player first says what
 * it means (every lesson but the mixed round), then picks the sentence whose tense fits, and sees why. Rounds come from
 * the server (checked there; a finished round counts for the league and badges when signed in) or from the bundled bank
 * when there is no server. End game closes the round (it doesn't count) and shows what was answered; leaving the page
 * ends it too.
 */
export const useTenseDetective = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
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
    async (lesson: RoundLesson) => {
      request.current += 1;
      const id = request.current;
      source.current = null;
      dispatch({ type: 'loading', lesson });
      const recent = readRecent(RECENT_KEY);
      const run = client ? await startRun(client, lesson, recent) : null;
      if (id !== request.current) return;
      if (client && run) {
        source.current = { kind: 'server', client, run: run.run };
        setOnline(true);
        dispatch({ type: 'loaded', start: run });
        return;
      }
      const bank = await loadItems();
      if (id !== request.current) return;
      const round = localRound(bank, lesson, recent, Math.random);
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

  const chooseMeaning = useCallback(
    async (tense: Tense) => {
      const current = source.current;
      if (!current || state.phase !== 'playing' || !state.item?.meaning || state.meaningPicked !== null) return;
      dispatch({ type: 'meaningChecking', tense });
      if (current.kind === 'local') {
        dispatch({ type: 'meaningReplied', reply: localMeaning(current.round, tense) });
        return;
      }
      const id = request.current;
      const reply = await sendMeaning(current.client, current.run, tense);
      if (id !== request.current) return;
      if (!reply) return lost();
      dispatch({ type: 'meaningReplied', reply });
    },
    [state.item, state.phase, state.meaningPicked, lost],
  );

  const pick = useCallback(
    async (sentence: string) => {
      const current = source.current;
      if (!current || !state.item || state.phase !== 'playing' || state.reply || state.picked !== null) return;
      if (state.item.meaning && !state.meaning) return;
      dispatch({ type: 'checking', picked: sentence });
      let reply;
      if (current.kind === 'local') {
        reply = localReply(current.round, sentence);
      } else {
        const id = request.current;
        reply = await sendAnswer(current.client, current.run, sentence);
        if (id !== request.current) return;
        if (!reply) return lost();
      }
      rememberRecent(RECENT_KEY, [reply.answer]);
      // A round that is over needs no closing when the player leaves.
      if (reply.over) source.current = null;
      dispatch({ type: 'replied', reply });
    },
    [state.item, state.phase, state.picked, state.reply, state.meaning, lost],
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
    /** Opens a lesson's explanation (0: the mixed round's). */
    open: (lesson: RoundLesson) => dispatch({ type: 'open', lesson }),
    /** Back to the list of lessons. */
    close: () => dispatch({ type: 'close' }),
    start: (lesson: RoundLesson) => void start(lesson),
    /** The same lesson again (the end screen's Play again). */
    replay: () => void start(state.lesson),
    chooseMeaning: (tense: Tense) => void chooseMeaning(tense),
    pick: (sentence: string) => void pick(sentence),
    next: () => dispatch({ type: 'next' }),
  };
};

export type TenseGame = ReturnType<typeof useTenseDetective>;
