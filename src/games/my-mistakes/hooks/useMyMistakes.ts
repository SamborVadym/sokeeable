import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useMistakeCount } from '../../../hooks/useMistakeCount';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { endRun, sendAnswer, startRun } from '../lib/mistakes';
import { translationOpenAt } from '../utils/explain';
import { initialRound, reduceRound } from '../utils/round';

type Source = { client: SupabaseClient; run: string };

/**
 * A round of My mistakes: up to ten questions the player got wrong in Grammar Quiz, English Traps and Sentence Builder,
 * dealt and checked by the server (signed in only). A right answer puts the mistake right; a wrong one keeps it for
 * later. End game closes the round (it doesn't count) and shows the answers so far; leaving the page ends it too.
 */
export const useMyMistakes = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const count = useMistakeCount();
  const [state, dispatch] = useReducer(reduceRound, initialRound);
  const [translationShown, setTranslationShown] = useState(false);
  const source = useRef<Source | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);

  // Leaving ends the round on the server.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current) void endRun(current.client, current.run);
    },
    [],
  );

  const start = useCallback(async () => {
    if (!client || !signedIn) return;
    request.current += 1;
    const id = request.current;
    source.current = null;
    setTranslationShown(false);
    dispatch({ type: 'loading' });
    const run = await startRun(client);
    if (id !== request.current) return;
    if (run === null) {
      dispatch({ type: 'empty' });
      return;
    }
    if (run === undefined) {
      dispatch({ type: 'failed' });
      return;
    }
    source.current = { client, run: run.run };
    dispatch({ type: 'loaded', start: run });
  }, [client, signedIn]);

  const submit = useCallback(
    async (answer: string | readonly string[]) => {
      const current = source.current;
      if (!current || state.phase !== 'playing' || state.reply || state.checking) return;
      const id = request.current;
      dispatch({ type: 'checking' });
      const reply = await sendAnswer(current.client, current.run, answer);
      if (id !== request.current) return;
      if (!reply) {
        source.current = null;
        dispatch({ type: 'failed' });
        return;
      }
      // A round that is over needs no closing when the player leaves.
      if (reply.over) source.current = null;
      dispatch({ type: 'replied', reply });
    },
    [state.checking, state.phase, state.reply],
  );

  /** End game: the server closes the round (it doesn't count), and the end screen shows what was answered. */
  const leave = useCallback(() => {
    const current = source.current;
    request.current += 1;
    source.current = null;
    if (current) void endRun(current.client, current.run);
    dispatch({ type: 'ended' });
  }, []);

  return {
    state,
    level,
    /** The page can play: signed in (not a guest) with a server. */
    canPlay: client !== null && signedIn,
    /** The mistakes to put right when the page opened (null until read). */
    count,
    /** The sentence's Ukrainian translation is open: from the start up to elementary, else after the button. */
    translationOpen: translationShown || translationOpenAt(level),
    toggleTranslation: () => setTranslationShown((shown) => !shown),
    /** "End game": asks first, then closes the round and shows what was answered. */
    end: useEndGame(leave),
    start: () => void start(),
    /** A choice is answered as soon as it is picked, as in Grammar Quiz and English Traps. */
    choose: (option: string) => {
      if (state.item?.kind !== 'choice' || state.reply || state.checking) return;
      dispatch({ type: 'pick', option });
      void submit(option);
    },
    place: (tile: number) => dispatch({ type: 'place', tile }),
    remove: (position: number) => dispatch({ type: 'remove', position }),
    clear: () => dispatch({ type: 'clear' }),
    /** Checks the sentence once every tile is placed. */
    check: () => {
      const { item, placed } = state;
      if (item?.kind !== 'order' || placed.length !== item.tiles.length) return;
      void submit(placed.map((index) => item.tiles[index] as string));
    },
    next: () => {
      setTranslationShown(false);
      dispatch({ type: 'next' });
    },
  };
};

export type MyMistakesGame = ReturnType<typeof useMyMistakes>;
