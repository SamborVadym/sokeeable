import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import type { Duration } from '../types/settings';
import { isDuration } from '../utils/settings';

/**
 * A leaderboard's button opens the test with its length (`?seconds=60`): that length is used for this visit without
 * changing the saved settings, and the parameter is dropped from the address. Returns whether a length is still
 * waiting to be applied (a round asked for by the address starts only after it).
 */
export const useDurationFromAddress = (choose: (duration: Duration) => void) => {
  const [params, setParams] = useSearchParams();
  const seconds = Number(params.get('seconds'));
  const wanted = isDuration(seconds) ? seconds : null;
  const done = useRef(false);

  useEffect(() => {
    if (wanted === null || done.current) return;
    done.current = true;
    setParams(
      (current) => {
        current.delete('seconds');
        return current;
      },
      { replace: true },
    );
    choose(wanted);
  }, [wanted, choose, setParams]);

  return wanted !== null;
};
