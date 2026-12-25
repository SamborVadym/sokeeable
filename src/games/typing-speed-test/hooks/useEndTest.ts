import { useEffect } from 'react';
import { useEndGame } from '../../../hooks/useEndGame';
import type { EndGame } from '../../../types/endGame';

type Test = {
  /** Stops the test where it is and shows its end screen. */
  endEarly: () => void;
  /** Holds the clock of a test the browser times while the question is open. */
  pause: (on: boolean) => void;
};

/**
 * The test's "End game": asks first (the clock stands still while it asks, unless the database keeps it), then stops
 * the test and shows its end screen, like every game. The test doesn't count.
 */
export const useEndTest = ({ endEarly, pause }: Test): EndGame => {
  const end = useEndGame(endEarly);
  const { confirming } = end;
  useEffect(() => {
    pause(confirming);
  }, [confirming, pause]);
  return end;
};
