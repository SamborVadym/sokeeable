import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel, useSignedOut } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { checkOrder, endRun, localSentences, nextSentences, startRun } from '../lib/sentences';
import type { BankSentence, Puzzle, SentenceLevel } from '../types/sentences';
import { checkLocally, currentPuzzle, initialBuilderState, isComplete, isFinished, placedWords, poolTiles, reduceBuilder, SET_SIZE, summarize, toPuzzle } from '../utils/builder';
import { sentenceLevelFor, translationOpenAt } from '../utils/levels';

/** The server takes a check only a second after the sentences were handed out (or the last check). */
const MIN_GAP_MS = 1100;

const wait = (ms: number) => new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

type Source = { kind: 'server'; client: SupabaseClient; run: string; practice: boolean } | { kind: 'local'; sentences: Map<string, BankSentence> };

/** Keys typed into a field, or Enter on a focused button (which presses it), are not game keys. */
const ignoredTarget = (target: EventTarget | null, key: string): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return true;
  return key === 'Enter' && ['BUTTON', 'A'].includes(target.tagName);
};

/**
 * Sentence Builder's state and actions: sets of 10 shuffled sentences for the profile's level, each order checked by
 * the server in a run that lasts while the player stays (the streak carries from set to set), or by the browser with
 * the bundled sentences when the server can't be used. Tiles move by tap, by drag and by keyboard (1–9 picks a word,
 * Backspace takes the last one back, Enter checks or goes on). `?practice=1` starts with the player's tricky sentences.
 */
export const useSentenceBuilder = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.account !== null);
  const profileLevel = usePlayLevel();
  const ownLevel = !useSignedOut();
  const level = sentenceLevelFor(profileLevel);
  const [searchParams] = useSearchParams();
  const [state, dispatch] = useReducer(reduceBuilder, initialBuilderState);
  // The player's own choice, else the level's (which can arrive after the page: the session or profile loads).
  const [openChoice, setOpenChoice] = useState<boolean | null>(null);
  const [online, setOnline] = useState(false);
  const source = useRef<Source | null>(null);
  const touched = useRef(0);
  const request = useRef(0);
  const dragged = useRef<number | null>(null);
  const answerRef = useRef<HTMLFieldSetElement>(null);
  const poolRef = useRef<HTMLFieldSetElement>(null);

  // Leaving ends the run (the next visit starts over), and a late reply must not change anything.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const serverSet = useCallback(
    async (forLevel: SentenceLevel, practice: boolean): Promise<Puzzle[] | null> => {
      if (!client) return null;
      const current = source.current;
      if (current?.kind === 'server' && current.practice === practice) {
        const puzzles = await nextSentences(client, current.run, forLevel, SET_SIZE);
        if (puzzles) return puzzles;
      }
      // No run yet, another kind of run, it went quiet for too long, or it reached its length: a new run (and streak).
      const run = await startRun(client, practice);
      const puzzles = run ? await nextSentences(client, run, forLevel, SET_SIZE) : null;
      if (!run || !puzzles) return null;
      if (current) dispatch({ type: 'restart' });
      source.current = { kind: 'server', client, run, practice };
      return puzzles;
    },
    [client],
  );

  const start = useCallback(
    async (wantPractice: boolean) => {
      request.current += 1;
      const id = request.current;
      dispatch({ type: 'loading' });
      const local = source.current?.kind === 'local';
      let practice = wantPractice && signedIn && !local;
      let puzzles = practice ? await serverSet(level, true) : null;
      if (!puzzles) {
        // Nothing to practise (or no server): a plain set.
        practice = false;
        puzzles = local ? null : await serverSet(level, false);
      }
      if (!puzzles) {
        const bundled = localSentences(level, SET_SIZE, Math.random);
        source.current = { kind: 'local', sentences: new Map(bundled.map((sentence) => [sentence.id, sentence])) };
        puzzles = bundled.map((sentence) => toPuzzle(sentence, Math.random));
      }
      touched.current = Date.now();
      if (id !== request.current) return;
      setOnline(source.current?.kind === 'server');
      dispatch({ type: 'loaded', puzzles, practice, now: Date.now() });
    },
    [level, serverSet, signedIn],
  );

  // A link from the profile's tricky sentences starts practising at once.
  const practiceLink = searchParams.get('practice') === '1';
  const startedFromLink = useRef(false);
  useEffect(() => {
    if (!practiceLink || startedFromLink.current) return;
    startedFromLink.current = true;
    void start(true);
  }, [practiceLink, start]);

  const puzzle = currentPuzzle(state);
  const finished = isFinished(state);
  const summary = useMemo(() => (finished ? summarize(state) : null), [finished, state]);

  const check = useCallback(async () => {
    const current = source.current;
    if (!current || !puzzle || !isComplete(state) || state.checking || state.reveal) return;
    const order = placedWords(state);
    dispatch({ type: 'check' });
    if (current.kind === 'local') {
      const sentence = current.sentences.get(puzzle.id) as BankSentence;
      dispatch({ type: 'checked', reply: checkLocally(sentence, order, state.tries, state.streak, state.best), now: Date.now() });
      return;
    }
    const id = request.current;
    const ms = Date.now() - state.shownAt;
    await wait(Math.max(0, touched.current + MIN_GAP_MS - Date.now()));
    const reply = await checkOrder(current.client, current.run, puzzle.id, order, ms);
    touched.current = Date.now();
    if (id !== request.current) return;
    dispatch(reply ? { type: 'checked', reply, now: Date.now() } : { type: 'failed' });
  }, [puzzle, state]);

  const next = useCallback(() => dispatch({ type: 'next', now: Date.now() }), []);

  /** End game: the run stops on the server (the next set starts a new one) and the end screen shows the sentences finished. */
  const endSet = useCallback(() => {
    request.current += 1;
    const current = source.current;
    if (current?.kind === 'server') {
      void endRun(current.client, current.run);
      source.current = null;
    }
    dispatch({ type: 'end', now: Date.now() });
  }, []);

  useEffect(() => {
    if (!puzzle) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || ignoredTarget(event.target, event.key)) return;
      if (event.key === 'Backspace') {
        dispatch({ type: 'remove', position: state.placed.length - 1 });
      } else if (event.key === 'Enter') {
        if (state.reveal) next();
        else void check();
      } else if (/^[1-9]$/.test(event.key)) {
        const tile = poolTiles(puzzle, state.placed)[Number(event.key) - 1];
        if (tile !== undefined) dispatch({ type: 'place', tile });
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [check, next, puzzle, state.placed, state.reveal]);

  const dropAt = useCallback((position?: number) => {
    if (dragged.current !== null) dispatch({ type: 'place', tile: dragged.current, at: position });
    dragged.current = null;
  }, []);

  const placedNow = state.placed;
  // Dropping on the sentence's free space puts the word at the end; on the words left, takes it out of the sentence.
  // (A drop on a word of the sentence is that word's own: it puts the dragged one before it.) Every new set and every
  // move gives `placed` a new array, so this runs again once the board is on the page.
  useEffect(() => {
    const answer = answerRef.current;
    const pool = poolRef.current;
    if (!answer || !pool) return undefined;
    const allow = (event: DragEvent) => event.preventDefault();
    const onWord = (event: DragEvent) => event.target instanceof Element && event.target.closest('button') !== null;
    const dropOnAnswer = (event: DragEvent) => {
      event.preventDefault();
      if (!onWord(event)) dropAt();
    };
    const dropOnPool = (event: DragEvent) => {
      event.preventDefault();
      const position = dragged.current === null ? -1 : placedNow.indexOf(dragged.current);
      if (position >= 0) dispatch({ type: 'remove', position });
      dragged.current = null;
    };
    answer.addEventListener('dragover', allow);
    answer.addEventListener('drop', dropOnAnswer);
    pool.addEventListener('dragover', allow);
    pool.addEventListener('drop', dropOnPool);
    return () => {
      answer.removeEventListener('dragover', allow);
      answer.removeEventListener('drop', dropOnAnswer);
      pool.removeEventListener('dragover', allow);
      pool.removeEventListener('drop', dropOnPool);
    };
  }, [dropAt, placedNow]);

  return {
    phase: state.phase,
    level,
    ownLevel,
    puzzle,
    step: state.step,
    total: state.puzzles.length || SET_SIZE,
    practice: state.practice,
    placed: state.placed,
    pool: puzzle ? poolTiles(puzzle, state.placed) : [],
    complete: isComplete(state),
    /** A first wrong try, waiting for the second. */
    tryAgain: state.tries > 0 && !state.checking && state.reveal === null,
    checking: state.checking,
    failed: state.failed,
    reveal: state.reveal,
    lastResult: state.reveal ? (state.results.at(-1) ?? null) : null,
    streak: state.streak,
    best: state.best,
    isLast: state.step === state.puzzles.length - 1,
    summary,
    canPractice: signedIn && online,
    translationOpen: openChoice ?? translationOpenAt(level),
    toggleTranslation: () => setOpenChoice((choice) => !(choice ?? translationOpenAt(level))),
    /** "End game": asks, then stops the run and shows the end screen (the set doesn't count). */
    end: useEndGame(endSet),
    start: () => void start(false),
    practiseTricky: () => void start(true),
    place: (tile: number) => dispatch({ type: 'place', tile }),
    remove: (position: number) => dispatch({ type: 'remove', position }),
    clear: () => dispatch({ type: 'clear' }),
    check: () => void check(),
    next,
    /** Dragging: a tile picked up (from the words left or the sentence), then dropped before a word of the sentence. */
    dragStart: (tile: number) => {
      dragged.current = tile;
    },
    dropAt: (position: number) => dropAt(position),
    allowDrop: (event: { preventDefault: () => void }) => event.preventDefault(),
    answerRef,
    poolRef,
  };
};

export type SentenceBuilderApi = ReturnType<typeof useSentenceBuilder>;
