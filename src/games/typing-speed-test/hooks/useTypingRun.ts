import { useCallback, useMemo, useRef } from 'react';
import { useSupabase } from '../../../hooks/useSupabase';
import { useAppStore } from '../../../store/appStore';
import { newClientId } from '../../../utils/pendingResults';
import { startTypingRun } from '../lib/typingRun';
import type { TypingRun, TypingRunStart } from '../types/run';

/**
 * The checked run of the test being played. Signed in, `begin` starts one on the server when the countdown starts;
 * `take` hands it over when the test ends, `cancel` drops it when the test is cancelled. Signed out (or without a
 * server) there is no run, and the test is kept for later as before.
 */
export const useTypingRun = () => {
  const client = useSupabase();
  const signedIn = useAppStore((state) => state.auth.status === 'signedIn');
  const current = useRef<TypingRun | null>(null);

  const begin = useCallback(
    (start: TypingRunStart) => {
      if (!client || !signedIn) {
        current.current = null;
        return;
      }
      const id = newClientId();
      current.current = { id, started: startTypingRun(client, id, start) };
    },
    [client, signedIn],
  );

  const cancel = useCallback(() => {
    current.current = null;
  }, []);

  /** A checked run is on: the database keeps its clock, so it can't be paused. */
  const checked = useCallback(() => current.current !== null, []);

  const take = useCallback((): TypingRun | null => {
    const run = current.current;
    current.current = null;
    return run;
  }, []);

  return useMemo(() => ({ begin, cancel, take, checked }), [begin, cancel, take, checked]);
};
