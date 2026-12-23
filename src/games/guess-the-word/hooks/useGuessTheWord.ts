import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useEndGame } from '../../../hooks/useEndGame';
import { usePlayLevel } from '../../../hooks/usePlayLevel';
import { useSupabase } from '../../../hooks/useSupabase';
import { addSavedWords } from '../../../lib/savedWords';
import { useAppStore } from '../../../store/appStore';
import { copyToClipboard } from '../../../utils/duelShare';
import { wantsTranslation } from '../../../utils/learner';
import { readRecent, rememberRecent } from '../../../utils/recentPicks';
import { loadWords } from '../data/words';
import { fetchStats, startRun } from '../lib/guess';
import type { GuessStats } from '../types/guess';
import { kyivDay } from '../utils/daily';
import { localRound } from '../utils/local';
import { parseSkip, shareText, SKIP_PARAM } from '../utils/share';
import { readDailyResult, RECENT_KEY, writeDailyResult } from '../utils/storage';
import { useGuessRound } from './useGuessRound';

type Status = 'idle' | 'busy' | 'done' | 'failed';

/**
 * Guess the Word's rounds: the word of the day or a practice word, from the server (signed in, the round counts) or, with
 * no server, from the bundled words. At the end: the player's numbers (signed in), saving the word to My words, and
 * sharing the coloured squares with a link that gives a friend a different word. A visitor who isn't signed in sees
 * today's result again instead of replaying the word.
 */
export const useGuessTheWord = (title: string, invite: string) => {
  const client = useSupabase();
  const member = useAppStore((state) => state.auth.status === 'signedIn');
  const translationFirst = wantsTranslation(usePlayLevel());
  const round = useGuessRound();
  const { loading, begin, show } = round;
  const [stats, setStats] = useState<GuessStats | null>(null);
  const [saved, setSaved] = useState<Status>('idle');
  const [copied, setCopied] = useState<Status>('idle');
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
      setCopied('idle');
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

  const share = useCallback(async () => {
    if (!finish) return;
    setCopied((await copyToClipboard(shareText(finish, title, invite))) ? 'done' : 'failed');
  }, [finish, invite, title]);

  return {
    round,
    signedIn: member,
    translationFirst,
    /** Whether this tab already played today's word (an account that played it elsewhere gets its result from the server). */
    playedToday: readDailyResult(today) !== null,
    stats: member && finish?.counted ? stats : null,
    canSave: member && client !== null,
    saved,
    copied,
    /** "End game": asks first, then ends the round (it doesn't count) and shows the word. */
    end: useEndGame(round.end),
    startDaily: () => void start(true),
    startPractice: () => void start(false),
    /** Whether the page was opened from a friend's shared result (its first round is a different word). */
    fromFriend: skip !== null,
    save: () => void save(),
    share: () => void share(),
  };
};
