import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import type { RoundRules } from '../types/round';
import { LAUNCH_PARAMS, parseLaunch } from '../utils/launch';

type Starters = { start: () => void; startDaily: () => void; startWith: (rules: RoundRules) => void; startDuel: () => void };

/**
 * Starts what the address asks for once the game is ready: today's daily word (`?play=daily`, the "Play today's
 * challenge" buttons) or one round by a leaderboard's rules (`?play=round&minutes=3&min=3`, its "Play" button; the
 * player's saved settings stay as they are), a round by the player's settings (`?play=round`, the league's button), or a new duel (`?play=duel`, the "Start a new duel" button). The request is then dropped from the address, so going back or reloading
 * doesn't start it again.
 */
export const useLaunch = (ready: boolean, { start, startDaily, startWith, startDuel }: Starters) => {
  const [params, setParams] = useSearchParams();
  const launch = parseLaunch(params);
  const wanted = launch !== null;
  // Started once per page, even if the address hasn't caught up yet.
  const started = useRef(false);
  const latest = useRef(launch);

  useEffect(() => {
    latest.current = launch;
  });

  // Once the address has dropped the request, a later one on the same page (the word review's "Play a round") starts too.
  useEffect(() => {
    if (!wanted) started.current = false;
  }, [wanted]);

  useEffect(() => {
    const request = latest.current;
    if (!wanted || !ready || started.current || !request) return;
    started.current = true;
    setParams(
      (current) => {
        LAUNCH_PARAMS.forEach((name) => current.delete(name));
        return current;
      },
      { replace: true },
    );
    if (request.kind === 'daily') startDaily();
    else if (request.kind === 'duel') startDuel();
    else if (request.kind === 'plain') start();
    else startWith(request.rules);
  }, [wanted, ready, start, startDaily, startWith, startDuel, setParams]);
};
