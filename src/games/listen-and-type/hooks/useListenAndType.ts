import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSpeech } from '../../../hooks/useSpeech';
import { useSupabase } from '../../../hooks/useSupabase';
import { addSavedWords } from '../../../lib/savedWords';
import { useAppStore } from '../../../store/appStore';
import { wantsTranslation } from '../../../utils/learner';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import type { Speech } from '../../../utils/speech';
import { loadItems } from '../data/items';
import { endRun, sendAnswer, startRun } from '../lib/listen';
import { tierOf } from '../utils/level';
import { localReply, localRound, localStart, type LocalRound } from '../utils/local';
import { initialRound, reduceRound } from '../utils/round';
import { RECENT_KEY } from '../utils/settings';
import { useListenSettings } from './useListenSettings';
import { hasNonEnglishLetters } from '../../../utils/englishLetters';

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; round: LocalRound };
type Status = 'idle' | 'busy' | 'done' | 'failed';

/** How fast the voice reads: a little slower than usual, and much slower on "Slower". */
const RATE = 0.9;
const SLOW_RATE = 0.55;

/**
 * A round of Listen & Type: ten words or sentences at the player's level, from the server (checked there; a finished
 * round counts for the league and badges when signed in) or from the bundled bank when there is no server. Each item is
 * read aloud, the player types it, and the answer is checked; a clue shows the first letters for anyone who can't listen.
 * End game closes the round (it doesn't count) and shows what was answered; leaving the page ends it too.
 */
export const useListenAndType = (speechForTests?: Speech | null) => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const { settings, pickKind, toggleClues } = useListenSettings();
  const speech = useSpeech(speechForTests);
  const noVoice = speech.voice === 'no';
  const [state, dispatch] = useReducer(reduceRound, initialRound);
  const [online, setOnline] = useState(false);
  const [saved, setSaved] = useState<Status>('idle');
  const source = useRef<Source | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Leaving ends the round on the server.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const clues = settings.clues || noVoice;

  const start = useCallback(async () => {
    speech.prime();
    request.current += 1;
    const id = request.current;
    source.current = null;
    setSaved('idle');
    dispatch({ type: 'loading' });
    const recent = readRecent(RECENT_KEY);
    const run = client ? await startRun(client, settings.kind, level, recent) : null;
    if (id !== request.current) return;
    if (client && run) {
      source.current = { kind: 'server', client, run: run.run };
      setOnline(true);
      dispatch({ type: 'loaded', start: run, clues });
      if (!clues) speech.say(run.item.text, RATE);
      return;
    }
    const bank = await loadItems();
    if (id !== request.current) return;
    const round = localRound(bank, settings.kind, tierOf(level), recent, Math.random);
    source.current = { kind: 'local', round };
    setOnline(false);
    const begin = localStart(round);
    dispatch({ type: 'loaded', start: begin, clues });
    if (!clues) speech.say(begin.item.text, RATE);
  }, [client, clues, level, settings.kind, speech]);

  const check = useCallback(async () => {
    const current = source.current;
    if (!current || state.phase !== 'playing' || state.reply || state.checking) return;
    if (state.typed.trim() === '') {
      dispatch({ type: 'empty' });
      return;
    }
    // A Ukrainian letter that looks English ("С", "е") would only be marked wrong: ask for English letters first.
    if (hasNonEnglishLetters(state.typed)) {
      dispatch({ type: 'notEnglish' });
      return;
    }
    let reply;
    if (current.kind === 'local') {
      reply = localReply(current.round, state.typed, state.clue);
    } else {
      const id = request.current;
      dispatch({ type: 'checking' });
      reply = await sendAnswer(current.client, current.run, state.typed, state.clue);
      if (id !== request.current) return;
      if (!reply) {
        source.current = null;
        dispatch({ type: 'failed' });
        return;
      }
    }
    rememberRecent(RECENT_KEY, [reply.text]);
    // A round that is over needs no closing when the player leaves.
    if (reply.over) source.current = null;
    dispatch({ type: 'replied', reply });
  }, [state.checking, state.clue, state.phase, state.reply, state.typed]);

  /** Next item: in the same tap, the box takes the focus (so a phone keeps its keyboard) and the item is read. */
  const next = useCallback(() => {
    const coming = state.reply?.over ? null : state.reply?.next;
    flushSync(() => dispatch({ type: 'next' }));
    if (!coming) return;
    inputRef.current?.focus();
    if (!clues) speech.say(coming.text, RATE);
  }, [clues, speech, state.reply]);

  /** End game: the server closes the round (it doesn't count), and the end screen shows what was answered. */
  const leave = useCallback(() => {
    const current = source.current;
    request.current += 1;
    source.current = null;
    if (current?.kind === 'server') void endRun(current.client, current.run);
    dispatch({ type: 'ended' });
  }, []);

  const missedWords = useMemo(
    () => (state.kind === 'word' ? state.answered.filter(({ mark }) => mark === 'w').map(({ text }) => text.toLowerCase()) : []),
    [state.answered, state.kind],
  );

  const save = useCallback(async () => {
    if (!client) return;
    setSaved('busy');
    setSaved((await addSavedWords(client, missedWords)) ? 'done' : 'failed');
  }, [client, missedWords]);

  return {
    state,
    settings,
    pickKind,
    toggleClues,
    signedIn,
    /** At pre-intermediate and below a word's Ukrainian translation comes first, else its English meaning. */
    translationFirst: wantsTranslation(level),
    /** The browser can't read English aloud here: clues open by themselves and there is nothing to listen to. */
    noVoice,
    /** Whether the round is checked by the server (and so may count), not played in the browser. */
    online,
    inputRef,
    missedWords,
    canSave: signedIn && client !== null,
    saved,
    /** "End game": asks first, then closes the round and shows what was answered. */
    end: useEndGame(leave),
    start: () => void start(),
    type: (text: string) => dispatch({ type: 'type', text }),
    openClue: () => dispatch({ type: 'clue' }),
    check: () => void check(),
    next,
    listen: (text: string) => speech.say(text, RATE),
    listenSlowly: (text: string) => speech.say(text, SLOW_RATE),
    save: () => void save(),
  };
};

export type ListenGame = ReturnType<typeof useListenAndType>;
