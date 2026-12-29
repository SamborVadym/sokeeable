import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useDailyWord } from '../../../hooks/useDailyWord';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { addSavedWords } from '../../../lib/savedWords';
import { useAppStore } from '../../../store/appStore';
import { wantsTranslation } from '../../../utils/learner';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadWords } from '../data/words';
import { fetchStats, startRun } from '../lib/guess';
import type { GuessStats } from '../types/guess';
import { kyivDay } from '../utils/daily';
import { localRound } from '../utils/local';
import { parseSkip, SKIP_PARAM } from '../utils/share';
import { readDailyResult, RECENT_KEY, writeDailyResult } from '../utils/storage';
import { useGuessRound } from './useGuessRound';

type Status = 'idle' | 'busy' | 'done' | 'failed';

/**
 * Guess the Word's rounds: the word of the day or a practice word, from the server (signed in, the round counts) or, with
 * no server, from the bundled words. At the end: the player's numbers (signed in), saving the word to My words, and
 * what to share (the coloured squares and a link that gives a friend a different word). A visitor who isn't signed in sees
 * today's result again instead of replaying the word.
 */
export const useGuessTheWord = () => {
  const client = useSupabase();
  const member = useAppStore((state) => state.auth.status === 'signedIn');
  const translationFirst = wantsTranslation(usePlayLevel());
  const round = useGuessRound();
  // An account that finished today's word on another device or in another tab.
  const dailyWord = useDailyWord();
  const { loading, begin, show } = round;
  const [stats, setStats] = useState<GuessStats | null>(null);
  const [saved, setSaved] = useState<Status>('idle');
  const request = useRef(0);
  // The start screen's day; a round always asks for the day it starts on.
  const [today] = useState(() => kyivDay(new Date()));
  // A friend's shared result: the group of their word (the link never names the word itself).
  const [params, setParams] = useSearchParams();
  const skip = parseSkip(params.get(SKIP_PARAM));
  const dropSkip = useCallback(() => {
    setParams(
      (current) => {
        current.delete(SKIP_PARAM);
        return current;
      },
      { replace: true },
    );
  }, [setParams]);

  const start = useCallback(
    async (daily: boolean) => {
      request.current += 1;
      const id = request.current;
      setSaved('idle');
      setStats(null);
      const day = kyivDay(new Date());
      // A visitor sees the tab's result again; an account asks the server, which keeps it.
      const kept = daily && !member ? readDailyResult(day) : null;
      if (kept) {
        show(kept);
        return;
      }
      loading();
      // A friend's link keeps only the first round off the sharer's word.
      const avoid = skip;
      if (avoid !== null) dropSkip();
      const recent = readRecent(RECENT_KEY);
      const run = client ? await startRun(client, daily, recent, avoid) : null;
      if (id !== request.current) return;
      if (client && run) {
        begin({ kind: 'server', client, round: run });
        return;
      }
      const bank = await loadWords();
      if (id === request.current) begin({ kind: 'local', bank, round: localRound(bank, daily, day, recent, Math.random, avoid) });
    },
    [begin, client, dropSkip, loading, member, show, skip],
  );

  const { finish } = round.state;
  // A finished round: its word joins the tab's recent words, today's result is kept for a visitor, and an account's
  // numbers are read again.
  useEffect(() => {
    if (!finish) return;
    rememberRecent(RECENT_KEY, [finish.word]);
    writeDailyResult(finish);
    if (!client || !member || !finish.counted) return;
    let live = true;
    void fetchStats(client).then((next) => {
      if (live) setStats(next);
    });
    return () => {
      live = false;
    };
  }, [client, finish, member]);

  const save = useCallback(async () => {
    if (!client || !finish) return;
    setSaved('busy');
    setSaved((await addSavedWords(client, [finish.word])) ? 'done' : 'failed');
  }, [client, finish]);

  return {
    round,
    signedIn: member,
    translationFirst,
    /** Whether today's word is already played: in this tab, or by the account anywhere (its round then shows the result again). */
    playedToday: readDailyResult(today) !== null || dailyWord !== null,
    stats: member && finish?.counted ? stats : null,
    canSave: member && client !== null,
    saved,
    /** "End game": asks first, then ends the round (it doesn't count) and shows the word. */
    end: useEndGame(round.end),
    startDaily: () => void start(true),
    startPractice: () => void start(false),
    /** Whether the page was opened from a friend's shared result (its first round is a different word). */
    fromFriend: skip !== null,
    save: () => void save(),
  };
};
