import { useCallback, useState, type MouseEvent } from 'react';
import { useNavigate } from 'react-router';
import { useLeaveGuard } from './useLeaveGuard';
import { useWayBack } from './usePageTrail';
import { GAMES_PAGE, isUnder } from '../utils/pageTrail';
import { REPORT_PATH } from '../utils/siteMenu';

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
  // The page the game was opened from: not the game's own (a round, a duel) and not the bug report form.
  const wanted = useCallback((page: string) => !isUnder(page, path) && !isUnder(page, REPORT_PATH), [path]);
  const back = useWayBack(wanted, GAMES_PAGE);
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

  return { atStart, report, visit, backToGame, leave, back };
};
