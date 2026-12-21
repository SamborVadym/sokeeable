import { useCallback, useState } from 'react';

/** The state of a game page's back link: is the game on its start screen, and a key that remounts the game to start it over. */
export const useGameShell = () => {
  // A game that never reports is treated as being on its start screen, so the link goes home.
  const [atStart, setAtStart] = useState(true);
  const [visit, setVisit] = useState(0);
  const report = useCallback((value: boolean) => setAtStart(value), []);
  const restart = useCallback(() => {
    setAtStart(true);
    setVisit((n) => n + 1);
  }, []);
  return { atStart, report, visit, restart };
};
