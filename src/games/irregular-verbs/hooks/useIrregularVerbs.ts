import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import { flushSync } from 'react-dom';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSecondLanguage } from '../../../hooks/useSecondLanguage';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadVerbs } from '../data/verbs';
import { endRun, nextVerb, sendAnswer, startRun } from '../lib/verbs';
import type { VerbReply } from '../types/verbs';
import { tierOf } from '../utils/level';
import { localNext, localReply, localRound, localStart, type LocalRound } from '../utils/local';
import { initialRound, LANGUAGE_KEY, RECENT_KEY, reduceRound, VERB_SECONDS } from '../utils/round';
import { useVerbClock } from './useVerbClock';
import { hasNonEnglishLetters } from '../../../utils/englishLetters';

type Source = { kind: 'server'; client: SupabaseClient; run: string } | { kind: 'local'; round: LocalRound };

/**
 * A round of Irregular Verbs: ten verbs at the player's level (and below), from the server (checked there, with the
 * clock; a finished round counts for the league and badges when signed in) or from the bundled bank without a server.
 * Each verb shows its base form, meaning and translation; the player types the past simple and the past participle
 * within 15 seconds, or the verb counts as wrong. End game closes the round (it doesn't count) and shows what was
 * answered; leaving the page ends it too.
 */
export const useIrregularVerbs = (now: () => number = Date.now) => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const level = usePlayLevel();
  const language = useSecondLanguage(LANGUAGE_KEY, 'irregularLanguage');
  const [state, dispatch] = useReducer(reduceRound, initialRound);
  const [online, setOnline] = useState(false);
  const source = useRef<Source | null>(null);
  // A reply that comes after leaving, or after a new round started, must change nothing.
  const request = useRef(0);
  const pastRef = useRef<HTMLInputElement>(null);
  const participleRef = useRef<HTMLInputElement>(null);

  // Leaving ends the round on the server.
  useEffect(
    () => () => {
      request.current += 1;
      const current = source.current;
      if (current?.kind === 'server') void endRun(current.client, current.run);
    },
    [],
  );

  const start = useCallback(async () => {
    const lang = language.lang;
    if (!lang) {
      language.ask();
      return;
    }
    request.current += 1;
    const id = request.current;
    source.current = null;
    dispatch({ type: 'loading' });
    const recent = readRecent(RECENT_KEY);
    const run = client ? await startRun(client, level, lang, recent) : null;
    if (id !== request.current) return;
    if (client && run) {
      source.current = { kind: 'server', client, run: run.run };
      setOnline(true);
      dispatch({ type: 'loaded', start: run, now: now() });
      return;
    }
    const bank = await loadVerbs();
    if (id !== request.current) return;
    const round = localRound(bank, tierOf(level), lang, recent, Math.random);
    source.current = { kind: 'local', round };
    setOnline(false);
    dispatch({ type: 'loaded', start: localStart(round), now: now() });
  }, [client, language, level, now]);

  const answer = useCallback(
    async (late: boolean) => {
      const current = source.current;
      if (!current || state.phase !== 'playing' || !state.item || state.reply || state.checking) return;
      let reply: VerbReply | null;
      if (current.kind === 'local') {
        reply = localReply(current.round, state.typedPast, state.typedParticiple, late);
      } else {
        const id = request.current;
        dispatch({ type: 'checking' });
        reply = await sendAnswer(current.client, current.run, state.typedPast, state.typedParticiple, late);
        if (id !== request.current) return;
        if (!reply) {
          source.current = null;
          dispatch({ type: 'failed' });
          return;
        }
      }
      rememberRecent(RECENT_KEY, [state.item.base]);
      // A round that is over needs no closing when the player leaves.
      if (reply.over) source.current = null;
      dispatch({ type: 'replied', reply });
    },
    [state.checking, state.item, state.phase, state.reply, state.typedParticiple, state.typedPast],
  );

  const check = useCallback(() => {
    if (state.typedPast.trim() === '' || state.typedParticiple.trim() === '') {
      dispatch({ type: 'empty' });
      (state.typedPast.trim() === '' ? pastRef : participleRef).current?.focus();
      return;
    }
    // A Ukrainian letter that looks English ("С", "е") would only be marked wrong: ask for English letters first.
    if (hasNonEnglishLetters(state.typedPast) || hasNonEnglishLetters(state.typedParticiple)) {
      dispatch({ type: 'notEnglish' });
      (hasNonEnglishLetters(state.typedPast) ? pastRef : participleRef).current?.focus();
      return;
    }
    void answer(false);
  }, [answer, state.typedParticiple, state.typedPast]);

  const clock = useVerbClock(state.deadline, state.phase === 'playing' && state.item !== null && !state.reply && !state.checking, VERB_SECONDS, () => void answer(true), now);

  /** Next verb: in the same tap the first box takes the focus (so a phone keeps its keyboard), then the verb comes. */
  const next = useCallback(async () => {
    if (!state.reply) return;
    if (state.reply.over) {
      dispatch({ type: 'finish' });
      return;
    }
    flushSync(() => dispatch({ type: 'advancing' }));
    pastRef.current?.focus();
    const current = source.current;
    if (!current) return;
    const id = request.current;
    const item = current.kind === 'local' ? localNext(current.round) : await nextVerb(current.client, current.run);
    if (id !== request.current) return;
    if (!item) {
      source.current = null;
      dispatch({ type: 'failed' });
      return;
    }
    dispatch({ type: 'shown', item, now: now() });
  }, [now, state.reply]);

  /** End game: the server closes the round (it doesn't count), and the end screen shows what was answered. */
  const leave = useCallback(() => {
    const current = source.current;
    request.current += 1;
    source.current = null;
    if (current?.kind === 'server') void endRun(current.client, current.run);
    dispatch({ type: 'ended' });
  }, []);

  /** Enter in the first box goes on to the second while it is empty, instead of checking half an answer. */
  const onPastKey = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Enter' || state.typedParticiple.trim() !== '') return;
      event.preventDefault();
      participleRef.current?.focus();
    },
    [state.typedParticiple],
  );

  return {
    state,
    signedIn,
    language,
    /** Whether the round is checked by the server (and so may count), not played in the browser. */
    online,
    pastRef,
    participleRef,
    secondsLeft: clock.secondsLeft,
    timeShare: clock.share,
    /** "End game": asks first, then closes the round and shows what was answered. */
    end: useEndGame(leave),
    start: () => void start(),
    typePast: (text: string) => dispatch({ type: 'type', field: 'past', text }),
    typeParticiple: (text: string) => dispatch({ type: 'type', field: 'participle', text }),
    onPastKey,
    check,
    next: () => void next(),
  };
};

export type VerbsGame = ReturnType<typeof useIrregularVerbs>;
