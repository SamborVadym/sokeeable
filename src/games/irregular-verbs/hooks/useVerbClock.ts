import { useEffect, useRef, useState } from 'react';

/** How often the clock is read: often enough for a smooth bar, rarely enough to cost nothing. */
const TICK_MS = 200;

/**
 * Seconds left (whole, rounded up) until `deadline`, and the share of time left (1 to 0) for the bar. While `running`,
 * the clock is read and `onTimeUp` runs once when the time runs out; stopped, it stays where it was. Without a deadline
 * it stands at full.
 */
export const useVerbClock = (deadline: number | null, running: boolean, seconds: number, onTimeUp: () => void, now: () => number = Date.now) => {
  const full = seconds * 1000;
  const [tick, setTick] = useState(() => now());
  const latest = useRef(onTimeUp);
  useEffect(() => {
    latest.current = onTimeUp;
  });

  useEffect(() => {
    if (deadline === null || !running) return undefined;
    let fired = false;
    const timer = setInterval(() => {
      const at = now();
      setTick(at);
      if (at >= deadline && !fired) {
        fired = true;
        latest.current();
      }
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [deadline, now, running]);

  // A tick from before this verb's clock started reads as a full clock.
  const left = deadline === null ? full : Math.min(full, Math.max(0, deadline - tick));
  return { secondsLeft: Math.ceil(left / 1000), share: left / full };
};
