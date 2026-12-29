import { useEffect, useRef, useState } from 'react';
import { msToNextUtcDay, utcDay } from '../../../utils/utcClock';

/** Today's UTC date (YYYY-MM-DD), the daily word's day. It changes at 00:00 UTC and when the tab comes back, so a page left open stays right. */
export const useToday = (now: () => Date = () => new Date()): string => {
  const [today, setToday] = useState(() => utcDay(now()));
  const nowRef = useRef(now);

  useEffect(() => {
    nowRef.current = now;
  });

  useEffect(() => {
    const refresh = () => setToday(utcDay(nowRef.current()));
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        refresh();
        schedule();
      }, msToNextUtcDay(nowRef.current()) + 1000);
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return today;
};
