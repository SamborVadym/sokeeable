import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { loadBank } from '../data/bank';
import { loadDuel, startTurn } from '../lib/swipe';
import type { SwipeDuel } from '../types/swipe';
import { definitions } from '../utils/deck';
import { duelLink } from '../utils/duel';
import { useSwipeRound } from './useSwipeRound';

type Shared = 'copied' | 'failed' | null;

/**
 * A swipe duel's page: the duel as the server shows it (read again on sign-in and after the viewer's turn), joining it
 * when a signed-in player (or guest) who isn't its creator opens an open duel, the viewer's turn on the duel's deck,
 * and its link to send to a friend.
 */
export const useSwipeDuel = (id: string) => {
  const client = useSupabase();
  const authStatus = useAppStore((state) => state.auth.status);
  const openDialog = useAppStore((state) => state.openDialog);
  const signedIn = authStatus === 'signedIn' || authStatus === 'guest';
  const round = useSwipeRound();
  const { loading, begin, reset, end: endRound } = round;
  // Ending a turn closes it on the server (it keeps its score) and goes to the home page.
  const navigate = useNavigate();
  const end = useEndGame(() => {
    endRound();
    void navigate('/');
  });
  const [duel, setDuel] = useState<SwipeDuel | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(client ? 'loading' : 'missing');
  const [turnFailed, setTurnFailed] = useState(false);
  const [shared, setShared] = useState<Shared>(null);
  const [reload, setReload] = useState(0);

  // Read again on sign-in or out, after the viewer's turn (the duel then shows their score, and the winner if the
  // other side has played), and after a turn that couldn't start.
  const turnDone = round.state.phase === 'done';
  useEffect(() => {
    if (!client || authStatus === 'loading') return undefined;
    let current = true;
    void loadDuel(client, id, signedIn).then((next) => {
      if (!current) return;
      setDuel(next);
      setStatus(next ? 'ready' : 'missing');
    });
    return () => {
      current = false;
    };
    // `reload` and `turnDone` are only triggers: the duel changed on the server.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [authStatus, client, id, reload, signedIn, turnDone]);

  const play = useCallback(async () => {
    if (!client) return;
    setTurnFailed(false);
    loading();
    const [turn, cards] = await Promise.all([startTurn(client, id), loadBank()]);
    if (!turn) {
      reset();
      setTurnFailed(true);
      setReload((count) => count + 1);
      return;
    }
    begin({ kind: 'server', client, round: turn, bank: definitions(cards) });
  }, [begin, client, id, loading, reset]);

  const link = duelLink(window.location.href, id);

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(link);
      setShared('copied');
    } catch {
      setShared('failed');
    }
  }, [link]);

  const phase = round.state.phase;
  return {
    duel,
    status,
    round,
    /** The cards are on the page (being loaded, played, or lost). */
    playing: phase === 'loading' || phase === 'playing' || phase === 'finishing' || phase === 'failed',
    signedIn,
    /** Playing as a guest (no account): offered one after the turn. */
    guest: authStatus === 'guest',
    end,
    turnFailed,
    link,
    shared,
    play: () => void play(),
    copy: () => void copy(),
    signIn: () => openDialog('signIn'),
  };
};
