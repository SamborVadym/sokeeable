import { useCallback } from 'react';
import { useClassTurn } from '../../../hooks/useClassTurn';
import { useSupabase } from '../../../hooks/useSupabase';
import { startClassTurn } from '../lib/memory';
import { useCardBacks } from './useCardBacks';
import { useMemoryBoard } from './useMemoryBoard';

/** A Memory Match class game: the shared class page and turn, played on the class's board in its language. */
export const useMemoryClass = (id: string) => {
  const client = useSupabase();
  const board = useMemoryBoard();
  const { back } = useCardBacks(board.state.finish);
  const { begin } = board;
  const start = useCallback(async () => {
    const turn = client ? await startClassTurn(client, id) : null;
    if (!client || !turn) return false;
    begin({ kind: 'server', client, run: turn.run, lang: turn.lang }, turn.found);
    return true;
  }, [begin, client, id]);
  const turn = useClassTurn('memory-match', id, { phase: board.state.phase, loading: board.loading, reset: board.reset, end: board.end }, start);
  return { ...turn, board, back };
};
