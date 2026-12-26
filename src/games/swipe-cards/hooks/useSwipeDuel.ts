import { useCallback, useEffect, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useDuelPing } from '../../../hooks/useLive';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { loadBank } from '../data/bank';
import { loadDuel, startTurn } from '../lib/swipe';
import type { SwipeDuel } from '../types/swipe';
import { definitions } from '../utils/deck';
import { duelLink } from '../utils/duel';
import { useSwipeRound } from './useSwipeRound';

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
  const [duel, setDuel] = useState<SwipeDuel | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(client ? 'loading' : 'missing');
  const [turnFailed, setTurnFailed] = useState(false);
  const [closing, setClosing] = useState(false);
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
      setClosing(false);
    });
    return () => {
      current = false;
    };
    // `reload` and `turnDone` are only triggers: the duel changed on the server.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [authStatus, client, id, reload, signedIn, turnDone]);

  // Ending a turn (End game, or leaving the page) closes it on the server, where it keeps its score; the duel page
  // then shows the duel read again, with the result when the other side has played (Vadym: the invited player saw none).
  const closeTurn = useCallback(async () => {
    setClosing(true);
    await endRound();
    setReload((count) => count + 1);
  }, [endRound]);
  const end = useEndGame(() => void closeTurn());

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

  const phase = round.state.phase;
  const playing = phase === 'loading' || phase === 'playing' || phase === 'finishing' || phase === 'failed';
  // The other player joined, played or declined: the page shows it at once (after the viewer's own turn, if one is on).
  useDuelPing(id, () => setReload((count) => count + 1), playing);

  return {
    duel,
    /** Loading also while an ended turn is being closed, so a stale "Continue" never shows. */
    status: closing ? 'loading' : status,
    round,
    /** The cards are on the page (being loaded, played, or lost). */
    playing,
    signedIn,
    /** Playing as a guest (no account): offered one after the turn. */
    guest: authStatus === 'guest',
    end,
    turnFailed,
    link,
    play: () => void play(),
    /** Reads the duel again (while waiting for the other player, as in Word Builder). */
    refresh: () => setReload((count) => count + 1),
    signIn: () => openDialog('signIn'),
  };
};
