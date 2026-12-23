import { useEffect, useState } from 'react';
import { countUpValue, motionAllowed } from '../utils/motion';

/** How long a score takes to count up. */
const COUNT_UP_MS = 900;

/**
 * A number that counts up from 0 to `target` when it first shows (an end screen's score). With reduced motion it is
 * the target at once.
 */
export const useCountUp = (target: number, duration: number = COUNT_UP_MS): number => {
  const [animate] = useState(motionAllowed);
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!animate) return undefined;
    let frame = 0;
    let started: number | null = null;
    const step = (time: number) => {
      started ??= time;
      const next = countUpValue(target, time - started, duration);
      setValue(next);
      if (next !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [animate, target, duration]);

  return animate ? value : target;
};
