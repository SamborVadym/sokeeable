import { useCallback, useState } from 'react';
import { useDuelLoad } from '../../../hooks/useDuelLoad';
import { useDuelAway } from '../../../hooks/useDuelAway';
import { useTurnAway } from '../../../hooks/useTurnAway';
import { waitsForOther } from '../../../utils/live';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { loadDuel, startTurn } from '../lib/memory';
import type { MemoryDuel } from '../types/memory';
import { duelLink } from '../utils/duel';
import { useMemoryBoard } from './useMemoryBoard';
import { useEndGame } from '../../../hooks/useEndGame';
import { useCardBacks } from './useCardBacks';

/**
 * A memory duel's page: the duel as the server shows it (read again on sign-in and after the viewer's turn), joining it
 * when a signed-in player who isn't its creator opens an open duel, the viewer's turn on the duel's board, and its link
 * to send to a friend.
 */
export const useMemoryDuel = (id: string) => {
  const client = useSupabase();
  const openDialog = useAppStore((state) => state.openDialog);
  const [turnFailed, setTurnFailed] = useState(false);
  const board = useMemoryBoard();
  const { back } = useCardBacks(board.state.finish);
  const { loading, begin, reset, end: endBoard } = board;
  const phase = board.state.phase;
  const playing = phase === 'loading' || phase === 'playing' || phase === 'failed';
  const { duel, status, signedIn, guest, reload, closeTurn } = useDuelLoad<MemoryDuel>({ id, load: loadDuel, waits: waitsForOther, playing, turnDone: phase === 'done' });
  // Leaving the game while the board is played: the other player sees it next to the result.
  const away = useTurnAway('memory-match', 'duel', id, phase === 'playing');
  const duelAway = useDuelAway('memory-match', duel);

  // Ending a turn (End game, or leaving the page) closes it on the server, where it keeps its score; the duel page
  // then shows the duel read again, with the result when the other side has played (Vadym: the invited player saw none).
  const end = useEndGame(() => void closeTurn(endBoard));

  const duelLang = duel?.lang ?? 'uk';
  const play = useCallback(async () => {
    if (!client) return;
    setTurnFailed(false);
    loading();
    const turn = await startTurn(client, id);
    if (!turn) {
      reset();
      setTurnFailed(true);
      reload();
      return;
    }
    begin({ kind: 'server', client, run: turn.run, lang: duelLang }, turn.found);
  }, [begin, client, duelLang, id, loading, reload, reset]);

  const link = duelLink(window.location.href, id);

  return {
    duel,
    status,
    board,
    back,
    /** The board is on the page (being loaded, played, or lost). */
    playing,
    signedIn,
    /** Playing as a guest (no account): offered one after the turn. */
    guest,
    end,
    /** The "You left the game" question after coming back during the turn. */
    away,
    /** Both players' time away, next to their results. */
    duelAway,
    turnFailed,
    link,
    play: () => void play(),
    signIn: () => openDialog('signIn'),
  };
};
