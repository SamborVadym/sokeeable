import { useEffect, useMemo, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { fetchReviewQueue, sendReview } from '../../../lib/wordReview';
import { useAppStore } from '../../../store/appStore';
import type { ReviewGrade } from '../../../types/review';
import { answer, currentCard, dueLeft, finishSession, reveal, startSession } from '../utils/review';
import type { ReviewSession } from '../utils/review';
import { useTranslationFirst } from './useLearner';
import { useMissedDefinitions } from './useMissedDefinitions';

/** Signed out (or without Supabase) there is no schedule to keep, so the review asks to sign in. */
type Status = 'signedOut' | 'loading' | 'error' | 'ready';

type Loaded = { key: string; due: number; session: ReviewSession } | { key: string; error: true };

const reviewStatus = (signedOut: boolean, ready: Loaded | null): Status => {
  if (signedOut) return 'signedOut';
  if (ready === null) return 'loading';
  return 'error' in ready ? 'error' : 'ready';
};

/**
 * The word review (Vadym, 2026-12-23): today's due saved words one at a time. The player says how well they knew each
 * one, the database decides when it comes back (`review_word`), and a word they didn't know comes back once more at the
 * end. "Review more" loads the next words due.
 */
export const useWordReview = (onPlayingChange?: (playing: boolean) => void) => {
  const client = useSupabase();
  const authStatus = useAppStore((state) => state.auth.status);
  const userId = useAppStore((state) => (state.auth.status === 'signedIn' ? (state.auth.account?.id ?? null) : null));
  const openDialog = useAppStore((state) => state.openDialog);
  const [round, setRound] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const key = client && userId ? `${userId}:${round}` : null;

  useEffect(() => {
    if (!client || key === null) return undefined;
    let current = true;
    void fetchReviewQueue(client).then((queue) => {
      if (!current) return;
      setLoaded(queue ? { key, due: queue.due, session: startSession(queue.words.map(({ word }) => word)) } : { key, error: true });
    });
    return () => {
      current = false;
    };
  }, [client, key]);

  const ready = loaded !== null && loaded.key === key ? loaded : null;
  const status = reviewStatus(!client || (authStatus !== 'loading' && userId === null), ready);
  const session = ready && !('error' in ready) ? ready.session : startSession([]);
  const due = ready && !('error' in ready) ? ready.due : 0;
  const setSession = (change: (session: ReviewSession) => ReviewSession) =>
    setLoaded((current) => (current && !('error' in current) ? { ...current, session: change(current.session) } : current));

  const words = useMemo(() => [...new Set(session.cards.map(({ word }) => word))], [session.cards]);
  const meanings = useMissedDefinitions(words, useTranslationFirst());
  const playing = status === 'ready' && !session.done;
  const end = useEndGame(() => setSession(finishSession), false);

  useEffect(() => {
    onPlayingChange?.(playing);
    return () => onPlayingChange?.(false);
  }, [playing, onPlayingChange]);

  const card = currentCard(session);
  return {
    status,
    session,
    card,
    meaning: card ? meanings[card.word] : undefined,
    playing,
    end,
    saveFailed,
    /** Words still due once this session is over. */
    left: dueLeft(due, session.tally),
    reveal: () => setSession(reveal),
    grade: (grade: ReviewGrade) => {
      if (!card || !session.revealed) return;
      setSession((current) => answer(current, grade));
      if (card.retry || !client) return;
      void sendReview(client, card.word, grade).then((ok) => {
        if (!ok) setSaveFailed(true);
      });
    },
    /** The next words due, at once. */
    more: () => {
      setSaveFailed(false);
      setRound((current) => current + 1);
    },
    signIn: () => openDialog('signIn'),
  };
};
