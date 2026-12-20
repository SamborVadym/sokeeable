import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { useSupabase } from './useSupabase';
import { useAppStore } from '../store/appStore';

/** The address parameter that asks a game to start a round at once (`?play=round`, the "Play" buttons on /stats). */
const PLAY_PARAM = 'play';
const PLAY_ROUND = 'round';

/**
 * Starts a round once when the address asks for one (`?play=round`), so a "Play" button lands in the game, not on its
 * start page. It waits until `ready` and until sign-in is known (a signed-in round must start on the server to count),
 * then drops the parameter, so going back or reloading doesn't start it again. The start runs a moment after mounting,
 * so a mount that is undone at once (React's strict mode) doesn't start a round that its own clean-up cancels.
 */
export const usePlayFromAddress = (start: () => void, ready = true) => {
  const [params, setParams] = useSearchParams();
  const wanted = params.get(PLAY_PARAM) === PLAY_ROUND;
  const client = useSupabase();
  const authKnown = useAppStore((state) => client === null || state.auth.status !== 'loading');
  const done = useRef(false);
  const latest = useRef(start);

  useEffect(() => {
    latest.current = start;
  });

  useEffect(() => {
    if (!wanted || !ready || !authKnown || done.current) return undefined;
    const timer = setTimeout(() => {
      done.current = true;
      setParams(
        (current) => {
          current.delete(PLAY_PARAM);
          return current;
        },
        { replace: true },
      );
      latest.current();
    }, 0);
    return () => clearTimeout(timer);
  }, [wanted, ready, authKnown, setParams]);
};
