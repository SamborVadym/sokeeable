import { useCallback, useEffect, useState } from 'react';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { loadDuel, startTurn } from '../lib/memory';
import type { MemoryDuel } from '../types/memory';
import { duelLink } from '../utils/duel';
import { useMemoryBoard } from './useMemoryBoard';
import { useEndGame } from '../../../hooks/useEndGame';
import { useCardBacks } from './useCardBacks';

type Shared = 'copied' | 'failed' | null;

/**
 * A memory duel's page: the duel as the server shows it (read again on sign-in and after the viewer's turn), joining it
 * when a signed-in player who isn't its creator opens an open duel, the viewer's turn on the duel's board, and its link
 * to send to a friend.
 */
export const useMemoryDuel = (id: string) => {
  const client = useSupabase();
  const authStatus = useAppStore((state) => state.auth.status);
  const openDialog = useAppStore((state) => state.openDialog);
  const signedIn = authStatus === 'signedIn' || authStatus === 'guest';
  const board = useMemoryBoard();
  const { back } = useCardBacks(board.state.finish);
  const { loading, begin, reset, end: endBoard } = board;
  // Ending a turn closes it on the server and goes to the home page (leaving the page closes it too).
  const end = useEndGame(endBoard, true);
  const [duel, setDuel] = useState<MemoryDuel | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing'>(client ? 'loading' : 'missing');
  const [turnFailed, setTurnFailed] = useState(false);
  const [shared, setShared] = useState<Shared>(null);

  const [reload, setReload] = useState(0);

  // Read again on sign-in or out, after the viewer's turn (the duel then shows their time, and the winner if the other
  // side has played), and after a turn that couldn't start.
  const turnDone = board.state.phase === 'done';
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
    const turn = await startTurn(client, id);
    if (!turn) {
      reset();
      setTurnFailed(true);
      setReload((count) => count + 1);
      return;
    }
    begin({ kind: 'server', client, run: turn.run }, turn.found);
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

  const phase = board.state.phase;
  return {
    duel,
    status,
    board,
    back,
    /** The board is on the page (being loaded, played, or lost). */
    playing: phase === 'loading' || phase === 'playing' || phase === 'failed',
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
