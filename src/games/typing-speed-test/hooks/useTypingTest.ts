import type { ChangeEvent, ClipboardEvent, KeyboardEvent } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildChartLayout, buildChartPoints } from '../utils/chart';
import { buildKeyHeat } from '../utils/keyboard';
import { isRestartShortcut } from '../utils/shortcuts';
import { buildPracticeText, missedKeys, missedWords } from '../utils/mistakes';
import { newSeed } from '../utils/random';
import {
  COUNTDOWN_MS,
  testStatus,
  createSession,
  getCountdownSeconds,
  getElapsedMs,
  getRemainingSeconds,
  handleInput,
  handleTick,
  startSession,
} from '../utils/session';
import { defaultSettings, isSettings, SETTINGS_KEY } from '../utils/settings';
import { computeStats } from '../utils/stats';
import { generateText, typedParagraphs } from '../utils/text';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { useHistory } from './useHistory';
import { useTypingRun } from './useTypingRun';
import { usePreference } from '../../../hooks/usePreference';
import { useSessionState } from './useSessionState';
import type { TestSession } from '../types/session';
import type { Duration } from '../types/settings';
import type { TextVariant } from '../types/text';

export const TICK_MS = 100;

/** Keys that would move the cursor inside the hidden input and break the comparison. */
const BLOCKED_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/** The paragraphs this tab typed lately (`recentPicks`): the next text opens with another one. */
const RECENT_PARAGRAPHS_KEY = 'typing-speed-test:recent';

const newDeal = () => ({ seed: newSeed(), recent: readRecent(RECENT_PARAGRAPHS_KEY) });

export const useTypingTest = () => {
  const [saved, setSettings] = useSessionState(SETTINGS_KEY, isSettings, defaultSettings);
  usePreference('typingTest', saved, isSettings, setSettings);
  // A test length chosen for this visit only (a leaderboard's button); choosing a length clears it.
  const [durationOverride, setDurationOverride] = useState<Duration | null>(null);
  const settings = useMemo(() => (durationOverride === null ? saved : { ...saved, duration: durationOverride }), [saved, durationOverride]);
  // The text's seed, and the paragraphs this tab typed lately (read with the seed, so the text stays put while typing).
  const [deal, setDeal] = useState(newDeal);
  const [session, setSession] = useState<TestSession>(createSession);
  /** Words to practise after a test; null for a normal text. */
  const [practiceWords, setPracticeWords] = useState<readonly string[] | null>(null);
  /** When the countdown after pressing Start ends; null when there is no countdown. */
  const [countdownEndsAt, setCountdownEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  /** The test was stopped with End game: its end screen shows how far it got, and it isn't saved. */
  const [endedEarly, setEndedEarly] = useState(false);
  /** The End game question is open on a test the browser times (signed out, or practice): its clock stands still. */
  const [paused, setPaused] = useState(false);
  /** When that pause began. */
  const pausedAt = useRef<number | null>(null);
  const { history, best, isNewBest, record } = useHistory();
  const typingRun = useTypingRun();
  const inputRef = useRef<HTMLInputElement>(null);
  const recordedRef = useRef<TestSession | null>(null);

  const durationMs = settings.duration * 1000;
  const { text, paragraphStarts } = useMemo(
    () =>
      practiceWords === null
        ? generateText(settings.variant, deal.seed, deal.recent)
        : { text: buildPracticeText(practiceWords, deal.seed), paragraphStarts: [] },
    [practiceWords, settings.variant, deal],
  );
  const isPractice = practiceWords !== null;
  const isRunning = session.status === 'running';
  const isFinished = session.status === 'finished';
  const status = testStatus(session.status, countdownEndsAt);
  const { errorIndexes } = session.typing;
  const missed = useMemo(
    () => ({
      words: missedWords(text, errorIndexes),
      keys: missedKeys(text, errorIndexes),
      keyHeat: buildKeyHeat(text, errorIndexes),
    }),
    [text, errorIndexes],
  );

  useEffect(() => {
    if (!isRunning || paused) {
      return undefined;
    }

    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);
      setSession((current) => handleTick(current, time, durationMs));
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [isRunning, durationMs, paused]);

  useEffect(() => {
    if (countdownEndsAt === null || paused) {
      return undefined;
    }

    const timer = setInterval(() => {
      const time = Date.now();
      setNow(time);

      if (time >= countdownEndsAt) {
        setCountdownEndsAt(null);
        setSession((current) => startSession(current, countdownEndsAt));
        inputRef.current?.focus();
      }
    }, TICK_MS);

    return () => clearInterval(timer);
  }, [countdownEndsAt, paused]);

  const stats = useMemo(
    () => computeStats(text, session.typing, getElapsedMs(session, now)),
    [text, session, now],
  );

  const chart = useMemo(
    () => (isFinished ? buildChartLayout(buildChartPoints(session.timeline, stats.elapsedMs)) : null),
    [isFinished, session.timeline, stats.elapsedMs],
  );

  useEffect(() => {
    // Practice texts are made of your own mistakes, so they don't count as results; nor does a test stopped with End game.
    if (!isFinished || isPractice || endedEarly || recordedRef.current === session) {
      return;
    }

    recordedRef.current = session;
    rememberRecent(RECENT_PARAGRAPHS_KEY, typedParagraphs(text, paragraphStarts, session.typing.typed.length));
    const run = typingRun.take();
    record({
      wpm: stats.wpm,
      rawWpm: stats.rawWpm,
      accuracy: stats.accuracy,
      duration: settings.duration,
      variant: settings.variant,
      finishedAt: session.endedAt ?? Date.now(),
    }, { stopOnError: settings.stopOnError, mistakes: session.typing.mistakes }, run && {
      ...run,
      typed: session.typing.typed,
      keystrokes: session.typing.keystrokes,
    });
  }, [isFinished, isPractice, endedEarly, session, stats, settings, record, typingRun, text, paragraphStarts]);

  useEffect(() => {
    if (session.status === 'idle') {
      inputRef.current?.focus();
    }
  }, [session.status]);

  const onChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const time = Date.now();
      const { value } = event.target;
      setNow(time);
      // Keys before Start, during the countdown and after the end are ignored.
      setSession((current) =>
        current.status === 'running'
          ? handleInput(current, text, value, time, durationMs, settings.stopOnError)
          : current,
      );
    },
    [text, durationMs, settings.stopOnError],
  );

  /** Back to the Start button, cancelling a countdown. */
  const reset = useCallback(() => {
    setSession(createSession());
    setCountdownEndsAt(null);
    setEndedEarly(false);
    setPaused(false);
    pausedAt.current = null;
    typingRun.cancel();
    inputRef.current?.focus();
  }, [typingRun]);

  /** Runs the countdown for `toType`; the timer and typing begin when it ends. A practice text is never checked or saved. */
  const beginCountdown = useCallback(
    (toType: string, practice: boolean) => {
      const time = Date.now();
      setNow(time);
      setCountdownEndsAt(time + COUNTDOWN_MS);
      // The database keeps the clock of a signed-in test from here (the countdown is part of what it expects).
      if (practice) {
        typingRun.cancel();
      } else {
        typingRun.begin({ duration: settings.duration, variant: settings.variant, stopOnError: settings.stopOnError, text: toType });
      }
      inputRef.current?.focus();
    },
    [typingRun, settings],
  );

  /** Starts the countdown; the timer and typing begin when it ends. */
  const start = useCallback(() => {
    if (session.status !== 'idle' || countdownEndsAt !== null) {
      return;
    }
    beginCountdown(text, isPractice);
  }, [session.status, countdownEndsAt, beginCountdown, text, isPractice]);

  /**
   * A new text (or a new practice text from `words`) whose countdown starts at once: the end screen's "Play again" and
   * "Practice these words" are a click on Start too, so they don't stop at the Start button first.
   */
  const launch = useCallback(
    (words: readonly string[] | null) => {
      const next = newDeal();
      const nextText = words === null ? generateText(settings.variant, next.seed, next.recent).text : buildPracticeText(words, next.seed);
      setPracticeWords(words);
      setDeal(next);
      setSession(createSession());
      setEndedEarly(false);
      setPaused(false);
      pausedAt.current = null;
      beginCountdown(nextText, words !== null);
    },
    [settings.variant, beginCountdown],
  );

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (BLOCKED_KEYS.has(event.key)) {
        event.preventDefault();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        start();
      }
    },
    [start],
  );

  /**
   * The text sits on top of the hidden input, so a click or tap on it never reaches the input.
   * This puts the focus back, which also brings the on-screen keyboard back on a phone.
   */
  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const onPaste = useCallback((event: ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
  }, []);

  /** Same text again, from the start. */
  const restart = reset;

  /** A new random text, from the start. Also leaves practice. */
  const newText = useCallback(() => {
    setPracticeWords(null);
    setDeal(newDeal());
    reset();
  }, [reset]);

  useEffect(() => {
    const onWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (isRestartShortcut(event.key, event.target)) {
        event.preventDefault();
        restart();
      }
    };

    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [restart]);

  const selectDuration = useCallback(
    (duration: Duration) => {
      setDurationOverride(null);
      setSettings({ ...saved, duration });
      reset();
    },
    [saved, setSettings, reset],
  );

  const selectVariant = useCallback(
    (variant: TextVariant) => {
      setSettings({ ...saved, variant });
      setPracticeWords(null);
      setDeal(newDeal());
      reset();
    },
    [saved, setSettings, reset],
  );

  const toggleStopOnError = useCallback(() => {
    setSettings({ ...saved, stopOnError: !saved.stopOnError });
    reset();
  }, [saved, setSettings, reset]);

  /** Uses this test length for now without saving it (opened from a leaderboard's button). */
  const chooseDurationOnce = useCallback(
    (duration: Duration) => {
      setDurationOverride(duration);
      reset();
    },
    [reset],
  );

  /** A new text made of the words you got wrong in this test; its countdown starts at once. */
  const practiceMissedWords = useCallback(() => {
    launch(missed.words.map(({ word }) => word));
  }, [missed.words, launch]);

  /**
   * While the End game question is open, a test the browser times stands still, like Word Builder's round. A checked
   * test (signed in) keeps running: the database keeps its clock.
   */
  const pause = useCallback(
    (on: boolean) => {
      const time = Date.now();
      if (on) {
        if (typingRun.checked() || pausedAt.current !== null) return;
        pausedAt.current = time;
        setPaused(true);
        return;
      }
      const since = pausedAt.current;
      if (since === null) return;
      pausedAt.current = null;
      const gap = time - since;
      setPaused(false);
      setSession((current) => (current.status === 'running' && current.startedAt !== null ? { ...current, startedAt: current.startedAt + gap } : current));
      setCountdownEndsAt((endsAt) => (endsAt === null ? null : endsAt + gap));
      setNow(time);
    },
    [typingRun],
  );

  /** End game: the test stops where it is and shows its end screen; it isn't saved and its checked run is dropped. */
  const endEarly = useCallback(() => {
    const time = Date.now();
    typingRun.cancel();
    setCountdownEndsAt(null);
    setPaused(false);
    pausedAt.current = null;
    setEndedEarly(true);
    setNow(time);
    setSession((current) => (current.status === 'finished' ? current : { ...current, status: 'finished', endedAt: current.startedAt === null ? null : time }));
  }, [typingRun]);

  /** "Play again" on the results: a new text (leaving practice), its countdown starting at once. */
  const playAgain = useCallback(() => launch(null), [launch]);

  return {
    settings,
    isPractice,
    text,
    paragraphStarts,
    typed: session.typing.typed,
    hasError: session.typing.hasError,
    mistakes: session.typing.mistakes,
    errorIndexes,
    missedWords: missed.words,
    missedKeys: missed.keys,
    keyHeat: missed.keyHeat,
    chart,
    status,
    countdown: countdownEndsAt === null ? null : getCountdownSeconds(countdownEndsAt, now),
    start,
    stats,
    remainingSeconds: getRemainingSeconds(session, now, durationMs),
    history,
    best,
    isNewBest: isNewBest && !isPractice && !endedEarly,
    lastResult: isFinished && !isPractice && !endedEarly ? (history[0] ?? null) : null,
    endedEarly,
    pause,
    endEarly,
    inputRef,
    onChange,
    onKeyDown,
    onPaste,
    focusInput,
    restart,
    newText,
    selectDuration,
    chooseDurationOnce,
    selectVariant,
    toggleStopOnError,
    practiceMissedWords,
    playAgain,
  };
};

/** Everything useTypingTest gives the page. */
export type TypingTest = ReturnType<typeof useTypingTest>;
