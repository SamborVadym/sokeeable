import { useCallback, useState } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import { useDuelLoad } from '../../../hooks/useDuelLoad';
import { waitsForOther } from '../../../utils/live';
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
  const openDialog = useAppStore((state) => state.openDialog);
  const [turnFailed, setTurnFailed] = useState(false);
  const round = useSwipeRound();
  const { loading, begin, reset, end: endRound } = round;
  const phase = round.state.phase;
  const playing = phase === 'loading' || phase === 'playing' || phase === 'finishing' || phase === 'failed';
  const { duel, status, signedIn, guest, reload, closeTurn } = useDuelLoad<SwipeDuel>({ id, load: loadDuel, waits: waitsForOther, playing, turnDone: phase === 'done' });

  // Ending a turn (End game, or leaving the page) closes it on the server, where it keeps its score; the duel page
  // then shows the duel read again, with the result when the other side has played (Vadym: the invited player saw none).
  const end = useEndGame(() => void closeTurn(endRound));

  const play = useCallback(async () => {
    if (!client) return;
    setTurnFailed(false);
    loading();
    const [turn, cards] = await Promise.all([startTurn(client, id), loadBank()]);
    if (!turn) {
      reset();
      setTurnFailed(true);
      reload();
      return;
    }
    begin({ kind: 'server', client, round: turn, bank: definitions(cards) });
  }, [begin, client, id, loading, reload, reset]);

  const link = duelLink(window.location.href, id);

  return {
    duel,
    status,
    round,
    /** The cards are on the page (being loaded, played, or lost). */
    playing,
    signedIn,
    /** Playing as a guest (no account): offered one after the turn. */
    guest,
    end,
    turnFailed,
    link,
    play: () => void play(),
    signIn: () => openDialog('signIn'),
  };
};
