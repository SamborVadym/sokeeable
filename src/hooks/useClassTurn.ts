import { useCallback, useEffect, useState } from 'react';
import { useClassGame } from './useClassGame';
import { useEndGame } from './useEndGame';
import { useTurnAway } from './useTurnAway';
import type { DuelGame } from '../types/duelRecord';

/** What the class page needs of a game's round: its phase and how to load, reset and end it. */
type TurnRound = { phase: string; loading: () => void; reset: () => void; end: () => Promise<void> };

/**
 * A student's one turn in a class game, the same in every game: the shared class page (`useClassGame`, paused while
 * the turn is on the screen), starting the turn (`begin` asks the server for it and starts the game's round; false
 * when it couldn't), and its end. Ending a turn (End game, or leaving the page) closes it on the server with the score
 * it has; after a turn, by the clock or by End game, the class is read again and shows the wait for the others or the
 * table, never a stale "Continue". Leaving the game during the turn is told to the teacher (`away`).
 */
export const useClassTurn = (game: DuelGame, id: string, round: TurnRound, begin: () => Promise<boolean>) => {
  const { phase, loading, reset, end: endRound } = round;
  const playing = phase === 'loading' || phase === 'playing' || phase === 'finishing' || phase === 'failed';
  const page = useClassGame(id, playing);
  // Leaving the game while the board is played: the teacher sees it next to the student.
  const away = useTurnAway(game, 'class', id, phase === 'playing');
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
    setTurnFailed(false);
    loading();
    if (await begin()) return;
    reset();
    setTurnFailed(true);
    reload();
  }, [begin, loading, reload, reset]);

  return { page, playing, end, away, turnFailed, play: () => void play() };
};
