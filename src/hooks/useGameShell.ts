import { useCallback, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import { useLeaveGuard } from './useLeaveGuard';
import { useCameFrom } from './usePageTrail';

/**
 * The state of a game page's back link: is the game on its start screen, where the player came from, and a key that remounts the game to start it
 * over. While a round is on, leaving it (the back link, the menu, Back) asks first (`useLeaveGuard`).
 */
export const useGameShell = (path: string) => {
  // A game that never reports is treated as being on its start screen, so the link goes back.
  const [atStart, setAtStart] = useState(true);
  const [visit, setVisit] = useState(0);
  const navigate = useNavigate();
  const leave = useLeaveGuard();
  const from = useCameFrom(path);
  const report = useCallback((value: boolean) => setAtStart(value), []);
  const restart = useCallback(() => {
    setAtStart(true);
    setVisit((n) => n + 1);
  }, []);

  /** The back link to the game's start screen: during a round it asks first, and "Yes" ends the round and goes. */
  const backToGame = (event: MouseEvent) => {
    if (!leave.held()) {
      restart();
      return;
    }
    event.preventDefault();
    leave.ask(() => {
      void navigate(path);
      restart();
    });
  };

  return { atStart, report, visit, backToGame, leave, from };
};
