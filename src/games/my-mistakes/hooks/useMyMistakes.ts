import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import { useSpeech } from '../../../hooks/useSpeech';
import { useEndGame } from '../../../hooks/useEndGame';
import { useMistakeCount } from '../../../hooks/useMistakeCount';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { wantsTranslation } from '../../../utils/learner';
import { endRun, sendAnswer, startRun, type MistakeAnswer } from '../lib/mistakes';
import type { MistakeItem } from '../types/mistakes';
import { translationOpenAt } from '../utils/explain';
import { initialRound, reduceRound } from '../utils/round';
import { hasNonEnglishLetters } from '../../../utils/englishLetters';

type Source = { client: SupabaseClient; run: string };

/** How fast the voice reads a listen, as in Listen & Type: a little slower than usual, and much slower on "Slower". */
const RATE = 0.9;
const SLOW_RATE = 0.55;

/**
 * A round of My mistakes: up to ten questions the player got wrong in Grammar Quiz, English Traps, Sentence Builder,
 * Phrasal Verbs, Irregular Verbs and Listen & Type, dealt and checked by the server (signed in only). A right answer puts the mistake right;
 * a wrong one keeps it for later. End game closes the round (it doesn't count) and shows the answers so far; leaving the
 * page ends it too. A Listen & Type mistake is read aloud as it comes up (or opens its clue when the browser has no
 * English voice), as in that game.
 */
export const useMyMistakes = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const count = useMistakeCount();
  const [state, dispatch] = useReducer(reduceRound, initialRound);
  const [translationShown, setTranslationShown] = useState(false);
  const speech = useSpeech();
  const noVoice = speech.voice === 'no';
  const inputRef = useRef<HTMLInputElement>(null);
  const participleRef = useRef<HTMLInputElement>(null);
  /** Reads a listen aloud as it comes up (not when there is no voice: its clue is open instead). */
  const readOut = useCallback(
    (item: MistakeItem | null) => {
      if (item?.kind === 'listen') speech.say(item.text, RATE);
    },
    [speech],
  );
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
    // Safari on iPhone speaks only from a tap: the tap on Start lets the round read aloud.
    speech.prime();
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
    dispatch({ type: 'loaded', start: run, autoClue: noVoice });
    readOut(run.item);
  }, [client, noVoice, readOut, signedIn, speech]);

  const submit = useCallback(
    async (answer: MistakeAnswer) => {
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
    /** The browser can't read English aloud: a listen opens its clue by itself and has nothing to listen to. */
    noVoice,
    /** A listen's clue shows the Ukrainian translation too at lower levels, as in Listen & Type. */
    clueTranslation: wantsTranslation(level),
    inputRef,
    listen: (text: string) => speech.say(text, RATE),
    listenSlowly: (text: string) => speech.say(text, SLOW_RATE),
    openClue: () => dispatch({ type: 'clue' }),
    type: (text: string) => dispatch({ type: 'type', text }),
    typeParticiple: (text: string) => dispatch({ type: 'typeParticiple', text }),
    participleRef,
    /** Enter in a verb's past simple box moves on to the past participle while that one is empty (as in Irregular Verbs). */
    onPastKey: (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter' || state.participle.trim() !== '') return;
      event.preventDefault();
      participleRef.current?.focus();
    },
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
    /** Checks the sentence once every tile is placed, or what was typed once there is something. */
    check: () => {
      const { item, placed, typed, participle, clue } = state;
      // A Ukrainian letter that looks English ("С", "е") would only be marked wrong: ask for English letters first.
      if ((item?.kind === 'listen' || item?.kind === 'forms') && (hasNonEnglishLetters(typed) || (item.kind === 'forms' && hasNonEnglishLetters(participle)))) {
        dispatch({ type: 'notEnglish' });
        return;
      }
      if (item?.kind === 'listen') {
        if (typed.trim() !== '') void submit({ typed, clue });
        return;
      }
      if (item?.kind === 'forms') {
        if (typed.trim() !== '' && participle.trim() !== '') void submit([typed, participle]);
        return;
      }
      if (item?.kind !== 'order' || placed.length !== item.tiles.length) return;
      void submit(placed.map((index) => item.tiles[index] as string));
    },
    /** Next question: a listen is read in the same tap, and its box takes the focus (so a phone keeps its keyboard). */
    next: () => {
      setTranslationShown(false);
      dispatch({ type: 'next' });
      const coming = state.reply?.over ? null : (state.reply?.next ?? null);
      if (coming?.kind === 'listen') {
        inputRef.current?.focus();
        readOut(coming);
      }
    },
  };
};

export type MyMistakesGame = ReturnType<typeof useMyMistakes>;
