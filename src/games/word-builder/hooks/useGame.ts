import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { BIG_WORDS, checkWordOnlineIfKnown } from '../data/words';
import { DAILY_DURATION_SECONDS, DAILY_MIN_LENGTH, GAME_DURATION_SECONDS, MIN_WORD_LENGTH, RECENT_WORDS_KEY } from '../utils/config';
import { dailyWord } from '../utils/daily';
import { utcDay } from '../../../utils/utcClock';
import { feedbackFor } from '../utils/feedback';
import { gameReducer, initialGameState } from '../utils/game';
import { keepPicked, sanitizeInput, tapTile } from '../utils/letters';
import type { FeedbackKind } from '../types/feedback';
import type { LookupResult } from '../types/network';
import type { CheckedResult, CheckedSource, CheckedStart } from '../types/checked';
import type { RoundRules, RoundSource } from '../types/round';
import { checkedError } from '../utils/checked';
import { roundDictionary } from '../utils/round';
import { possibleWords, totalWords } from '../utils/possible';
import { pickFresh, readRecent, rememberRecent } from '../../../utils/recentPicks';
import { withoutSkipped } from '../utils/share';
import { validateWord } from '../utils/validation';
import { useCountdown } from './useCountdown';

type Options = {
  dictionary: ReadonlySet<string>;
  bigWords?: readonly string[];
  random?: () => number;
  durationSeconds?: number;
  minLength?: number;
  /** Fallback for words missing from the offline list. */
  lookup?: (word: string) => Promise<LookupResult>;
  /** Today's date, for the daily word. */
  now?: () => Date;
  /** Called when a word is accepted or rejected and when time runs out (for sounds and animations). */
  onFeedback?: (kind: FeedbackKind) => void;
  /** Rounds from the database (when Supabase is set up); without it, rounds come from `dictionary` and `bigWords`. */
  rounds?: RoundSource | undefined;
  /** Server-checked rounds (signed in): the daily challenge is played on them. */
  checked?: CheckedSource | undefined;
  /** The big word of a friend's shared result: the next plain round is never that word. */
  skip?: string | null;
  /** Called when a round has used `skip`, so the address can drop it. */
  onSkipUsed?: () => void;
};

type Entry = { input: string; picked: number[] };

const EMPTY_ENTRY: Entry = { input: '', picked: [] };

/** When a checked round can't be finished (no connection), it is asked again this many times, this far apart. */
const FINISH_RETRIES = 4;
const FINISH_RETRY_MS = 2000;

/** Solo game state. A multiplayer mode can reuse the reducer and swap where the big word and timer come from. */
export const useGame = ({
  dictionary,
  bigWords = BIG_WORDS,
  random = Math.random,
  durationSeconds = GAME_DURATION_SECONDS,
  minLength = MIN_WORD_LENGTH,
  lookup = checkWordOnlineIfKnown,
  now = () => new Date(),
  onFeedback,
  rounds,
  checked,
  skip = null,
  onSkipUsed,
}: Options) => {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const previousState = useRef(state);

  useEffect(() => {
    const kind = feedbackFor(previousState.current, state);
    previousState.current = state;
    if (kind !== null) onFeedback?.(kind);
  }, [state, onFeedback]);
  // What the player is building. `picked` holds the tapped tiles, by index, so the tapped tile (not just the first one
  // with that letter) shows as used. Updated as one value, so quick taps never read a stale input.
  const [entry, setEntry] = useState<Entry>(EMPTY_ENTRY);
  const { input, picked } = entry;
  const [pending, setPending] = useState(0);
  // The day (YYYY-MM-DD) of the shared daily word if this round is one, fixed when it starts: a round that runs past
  // midnight still counts for the day it was started on.
  const [dailyDate, setDailyDate] = useState<string | null>(null);
  // Words being checked online right now, so a quick second submit of the same word doesn't start another check.
  const pendingWords = useRef(new Set<string>());

  // Computed once per round (the big word only changes at the start).
  // The words of this round: from its database round, else the whole bundled dictionary.
  const [roundWords, setRoundWords] = useState<ReadonlySet<string> | null>(null);
  const words = roundWords ?? dictionary;
  const possible = useMemo(() => possibleWords(state.bigWord, words, state.minLength), [state.bigWord, words, state.minLength]);
  // A database round is on its way (or failed): starting twice is ignored, and the start screen can say so.
  const [starting, setStarting] = useState(false);
  const [startFailed, setStartFailed] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // "End game" pauses the clock and asks before finishing early, so a stray tap doesn't end the round.
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [endedEarly, setEndedEarly] = useState(false);

  // A server-checked round (the daily challenge): its session, its own length and, once over, its result.
  const [session, setSession] = useState<CheckedStart | null>(null);
  const [checkedResult, setCheckedResult] = useState<CheckedResult | null>(null);
  // The running checked round is a duel or class turn: once the database has it, the duel or class page shows how it stands.
  const [duelTurn, setDuelTurn] = useState(false);
  // The daily word has fixed rules for everyone; other rounds follow the player's settings.
  const [fixedSeconds, setFixedSeconds] = useState<number | null>(null);
  const seconds = session ? session.secondsLeft : (fixedSeconds ?? durationSeconds);

  const finish = useCallback(() => dispatch({ type: 'finish' }), []);
  // The database keeps a checked round's clock, so "End game" doesn't pause it.
  const remaining = useCountdown(seconds, state.phase === 'playing', finish, confirmingEnd && !session);

  // When a checked round ends, the database writes it and hands over every answer (shown on the results screen).
  useEffect(() => {
    if (state.phase !== 'finished' || !session || !checked || checkedResult?.session === session.session) return undefined;
    let current = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A dropped connection at the very end must not lose the answers: ask again a few times.
    const attempt = (left: number) => {
      void checked.finish(session.session).then((result) => {
        if (!current) return;
        if (result) {
          setCheckedResult(result);
          setRoundWords(new Set(result.answers));
          // A duel or class turn waits on its saving message until the database has it, however long that takes.
        } else if (left > 0 || duelTurn) {
          timer = setTimeout(() => attempt(left - 1), FINISH_RETRY_MS);
        }
      });
    };
    attempt(FINISH_RETRIES);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [state.phase, session, checked, checkedResult, duelTurn]);

  const updateInput = (change: (input: string) => string) =>
    setEntry((current) => {
      const next = change(current.input);
      return { input: next, picked: keepPicked(state.bigWord, next, current.picked) };
    });

  const begin = (
    bigWord: string,
    date: string | null,
    ownWords: ReadonlySet<string> | null = null,
    rules: RoundRules = { minLength, seconds: null },
  ) => {
    rememberRecent(RECENT_WORDS_KEY, [bigWord]);
    setFixedSeconds(date === null ? rules.seconds : DAILY_DURATION_SECONDS);
    setRoundWords(ownWords);
    setEntry(EMPTY_ENTRY);
    setShowAll(false);
    setConfirmingEnd(false);
    setEndedEarly(false);
    setDailyDate(date);
    dispatch({ type: 'start', bigWord, minLength: rules.minLength });
  };

  /** The daily challenge on the database: one checked round with fixed rules; null when it can't be started. */
  const startChecked = async (start: () => Promise<CheckedStart | null>): Promise<boolean> => {
    setStarting(true);
    setStartFailed(false);
    const started = await start();
    setStarting(false);
    if (!started) return false;
    setSession(started);
    setCheckedResult(null);
    begin(started.bigWord, started.day, new Set(), { minLength: started.minLength, seconds: null });
    // A reload picks up a running attempt with what was already found.
    started.found.forEach((word) => dispatch({ type: 'acceptVerified', word, bigWord: started.bigWord }));
    return true;
  };

  /**
   * With the database: one round from it (or from the rounds already loaded), else the bundled words. The bundled
   * dictionary is loaded only then, so normally the browser never downloads the whole word list.
   */
  // The daily word has fixed rules; another round follows `custom` rules when given, else the player's settings.
  const rulesFor = (date: string | null, custom: RoundRules | null): RoundRules =>
    date === null ? (custom ?? { minLength, seconds: null }) : { minLength: DAILY_MIN_LENGTH, seconds: null };

  const startFromDatabase = async (source: RoundSource, date: string | null, custom: RoundRules | null = null, avoid: string | null = null) => {
    if (starting) return;
    setStarting(true);
    setStartFailed(false);
    const round = await (avoid === null ? source.load(date ?? undefined) : source.load(undefined, avoid));
    if (round) {
      setStarting(false);
      const rules = rulesFor(date, custom);
      begin(round.bigWord, date, roundDictionary(round, rules.minLength), rules);
      return;
    }
    const fallback = await source.fallback().catch(() => null);
    setStarting(false);
    if (!fallback) {
      setStartFailed(true);
      return;
    }
    const rules = rulesFor(date, custom);
    begin(date ? dailyWord(date, bigWords) : pickFresh(withoutSkipped(bigWords, avoid), readRecent(RECENT_WORDS_KEY), random), date, fallback, rules);
  };

  /** A normal round, by the player's settings or, for this round only, by `custom` rules (a leaderboard's button). */
  const start = (custom: RoundRules | null = null) => {
    setSession(null);
    setDuelTurn(false);
    // A finished daily round's result must not be shown on the next (plain) one.
    setCheckedResult(null);
    // A friend's shared result keeps only this round off the sharer's big word.
    const avoid = skip;
    if (avoid !== null) onSkipUsed?.();
    if (rounds) void startFromDatabase(rounds, null, custom, avoid);
    else begin(pickFresh(withoutSkipped(bigWords, avoid), readRecent(RECENT_WORDS_KEY), random), null, null, rulesFor(null, custom));
  };

  /**
   * Everyone gets the same big word on the same day. Signed in, it is the daily challenge (checked by the database);
   * otherwise, or when that can't start, a plain round on the day's word (from the database, else picked from the date).
   */
  const startDaily = async () => {
    if (starting) return;
    setSession(null);
    setDuelTurn(false);
    if (checked && (await startChecked(checked.startDaily))) return;
    const date = utcDay(now());
    if (rounds) await startFromDatabase(rounds, date);
    else begin(dailyWord(date, bigWords), date, null, { minLength: DAILY_MIN_LENGTH, seconds: null });
  };

  /** Plays the player's turn of a duel (checked by the database); says so on the start screen when it can't. */
  const startDuel = async (duel: string) => {
    if (starting || !checked) return;
    setSession(null);
    const started = await startChecked(() => checked.startDuel(duel));
    setDuelTurn(started);
    if (!started) setStartFailed(true);
  };

  /** Plays the player's one turn of a class game (checked by the database, like a duel turn). */
  const startClass = async (classId: string) => {
    if (starting || !checked) return;
    setSession(null);
    const started = await startChecked(() => checked.startClass(classId));
    setDuelTurn(started);
    if (!started) setStartFailed(true);
  };

  const reset = useCallback(() => {
    setSession(null);
    setDuelTurn(false);
    setCheckedResult(null);
    setEntry(EMPTY_ENTRY);
    setDailyDate(null);
    setShowAll(false);
    setConfirmingEnd(false);
    setEndedEarly(false);
    dispatch({ type: 'reset' });
  }, []);

  // A duel turn the database has written goes straight back to the duel page, which now shows the result (or that the
  // other player hasn't played yet), so the player who finishes last sees at once who won. The round reached the
  // account's stats in the same render (`checkedRound`), before this runs.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- the turn is over: back to the duel page
    if (duelTurn && checkedResult) reset();
  }, [duelTurn, checkedResult, reset]);

  const toggleShowAll = () => setShowAll((value) => !value);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value;
    const cleaned = sanitizeInput(raw);
    updateInput(() => cleaned);
    // Anything but a-z is dropped; tell the player instead of silently ignoring the key (e.g. Ukrainian layout).
    dispatch({ type: cleaned.length < raw.length ? 'badCharacters' : 'clearError' });
  };

  /** Tap a letter tile to add its letter (for touch screens); a used tile does nothing. */
  const tap = (index: number) => {
    setEntry((current) => tapTile(state.bigWord, current.input, current.picked, index) ?? current);
    dispatch({ type: 'clearError' });
  };

  const backspace = () => updateInput((value) => value.slice(0, -1));

  const clear = () => updateInput(() => '');

  const verifyOnline = async (word: string, bigWord: string) => {
    pendingWords.current.add(word);
    setPending((count) => count + 1);
    // A failed lookup (for example the offline word list chunk can't be loaded) is "unavailable", never a hang.
    const result = await lookup(word).catch((): LookupResult => 'unavailable');
    pendingWords.current.delete(word);
    setPending((count) => count - 1);
    dispatch(
      result === 'found'
        ? { type: 'acceptVerified', word, bigWord }
        : { type: 'reject', error: result === 'missing' ? 'not-a-word' : 'check-failed', bigWord },
    );
  };

  /** A checked round: the rules are checked here, the word itself by the database. */
  const submitChecked = async (source: CheckedSource, sessionId: string, word: string, bigWord: string) => {
    pendingWords.current.add(word);
    setPending((count) => count + 1);
    const reply = await source.submit(sessionId, word);
    pendingWords.current.delete(word);
    setPending((count) => count - 1);
    if (reply === 'ok') {
      dispatch({ type: 'acceptVerified', word, bigWord });
      return;
    }
    const error = checkedError(reply);
    if (error) dispatch({ type: 'reject', error, bigWord });
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (input === '') return;
    const word = input;
    setEntry(EMPTY_ENTRY);
    if (session && checked) {
      const rules = validateWord({ word, bigWord: state.bigWord, found: state.words, dictionary: new Set([word]), minLength: state.minLength });
      if (!rules.ok) dispatch({ type: 'reject', error: rules.error, bigWord: state.bigWord });
      else if (!pendingWords.current.has(word)) void submitChecked(checked, session.session, word, state.bigWord);
      return;
    }
    const result = validateWord({ word, bigWord: state.bigWord, found: state.words,
      dictionary: words,
      minLength: state.minLength,
    });
    // Only a word that follows every rule but is missing from the offline list goes online; the game never waits for it.
    if (!result.ok && result.error === 'not-a-word') {
      if (pendingWords.current.has(word)) return;
      void verifyOnline(word, state.bigWord);
      return;
    }
    dispatch({ type: 'submit', word, dictionary: words });
  };

  return {
    phase: state.phase,
    bigWord: state.bigWord,
    daily: dailyDate !== null,
    dailyDate,
    minLength: state.minLength,
    words: state.words,
    error: state.error,
    input,
    picked,
    remaining,
    checking: pending > 0,
    possible,
    possibleCount: possible.length,
    // A checked round's answers arrive only at the end; until then the database says how many there are.
    total: session && !checkedResult ? Math.max(session.possible, state.words.length) : totalWords(possible, state.words),
    /** The daily challenge: its number and whether this attempt counts, once the round is over. */
    challenge: checkedResult && checkedResult.day !== null ? { number: checkedResult.number, counted: checkedResult.counted, day: checkedResult.day } : null,
    /** The round the database wrote for a checked round (for stats and best scores). */
    checkedRound: checkedResult,
    checked: session !== null,
    minutes: session ? session.minutes : (fixedSeconds ?? durationSeconds) / 60,
    showAll,
    toggleShowAll,
    confirmingEnd,
    endedEarly,
    askEnd: () => setConfirmingEnd(true),
    cancelEnd: () => setConfirmingEnd(false),
    /** Finishes the round now; it counts like a round that ran out of time. */
    endNow: () => {
      setConfirmingEnd(false);
      setEndedEarly(true);
      finish();
    },
    start: () => start(),
    /** A round by the given rules, this round only. */
    startWith: (rules: RoundRules) => start(rules),
    startDaily: () => void startDaily(),
    startDuel: (duel: string) => void startDuel(duel),
    startClass: (classId: string) => void startClass(classId),
    starting,
    startFailed,
    reset,
    /** After the daily word the end screen's button starts a plain round instead ("New round"). */
    /** A duel or class turn is over and on its way to the database. */
    savingTurn: duelTurn && state.phase === 'finished',
    newRound: !duelTurn && dailyDate !== null,
    /**
     * "Play again" starts a plain round at once with a new random big word, by the player's settings. The daily word
     * can't be played twice, so after it "New round" does the same; a duel turn goes back to the duel page.
     */
    playAgain: () => (duelTurn ? reset() : start()),
    handleChange,
    handleSubmit,
    tap,
    backspace,
    clear,
  };
};
