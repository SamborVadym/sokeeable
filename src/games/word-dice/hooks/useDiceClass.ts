import { useCallback, useEffect, useState } from 'react';
import { useClassGame } from '../../../hooks/useClassGame';
import { useEndGame } from '../../../hooks/useEndGame';
import { useSupabase } from '../../../hooks/useSupabase';
import { startClassTurn } from '../lib/dice';
import { useDiceRound } from './useDiceRound';

/**
 * A Word Dice class game: the shared class page (lobby, Start, live table, results), and the student's one turn on the
 * class's dice. Ending a turn (End game, or leaving the page) closes it on the server with the score it has; the class
 * is read again after a turn, so the student sees the wait for the others or the table.
 */
export const useDiceClass = (id: string) => {
  const client = useSupabase();
  const round = useDiceRound();
  const { loading, begin, reset, end: endRound } = round;
  const phase = round.state.phase;
  const playing = phase === 'loading' || phase === 'playing' || phase === 'finishing' || phase === 'failed';
  const page = useClassGame(id, playing);
  const { reload, wait } = page;
  const [turnFailed, setTurnFailed] = useState(false);

  // The clock ran out and the turn's end was read (which closes it on the server): read the class again.
  const turnDone = phase === 'done';
  useEffect(() => {
    if (!turnDone) return;
    wait();
    reload();
  }, [reload, turnDone, wait]);

  const closeTurn = useCallback(async () => {
    wait();
    await endRound();
    reload();
  }, [endRound, reload, wait]);
  const end = useEndGame(() => void closeTurn());

  const play = useCallback(async () => {
    if (!client) return;
    setTurnFailed(false);
    loading();
    const turn = await startClassTurn(client, id);
    if (!turn) {
      reset();
      setTurnFailed(true);
      reload();
      return;
    }
    begin({ kind: 'server', client, round: turn });
  }, [begin, client, id, loading, reload, reset]);

  return { page, round, playing, end, turnFailed, play: () => void play() };
};
