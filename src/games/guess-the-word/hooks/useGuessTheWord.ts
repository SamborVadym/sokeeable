import { useCallback, useEffect, useRef, useState } from 'react';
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
import { shareText } from '../utils/share';
import { readDailyResult, RECENT_KEY, writeDailyResult } from '../utils/storage';
import { useGuessRound } from './useGuessRound';

type Status = 'idle' | 'busy' | 'done' | 'failed';

/**
 * Guess the Word's rounds: the word of the day or a practice word, from the server (signed in, the round counts) or, with
 * no server, from the bundled words. At the end: the player's numbers (signed in), saving the word to My words, and
 * sharing the coloured squares. A visitor who isn't signed in sees today's result again instead of replaying the word.
 */
export const useGuessTheWord = (title: string) => {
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
      const recent = readRecent(RECENT_KEY);
      const run = client ? await startRun(client, daily, recent) : null;
      if (id !== request.current) return;
      if (client && run) {
        begin({ kind: 'server', client, round: run });
        return;
      }
      const bank = await loadWords();
      if (id === request.current) begin({ kind: 'local', bank, round: localRound(bank, daily, day, recent, Math.random) });
    },
    [begin, client, loading, member, show],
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
    setCopied((await copyToClipboard(shareText(finish, title))) ? 'done' : 'failed');
  }, [finish, title]);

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
    save: () => void save(),
    share: () => void share(),
  };
};
