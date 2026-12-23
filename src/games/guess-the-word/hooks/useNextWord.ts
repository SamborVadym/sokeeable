import { useEffect, useState } from 'react';
import { msToNextWord } from '../utils/daily';

/** The time until the next word of the day, kept up to date every 30 seconds. */
export const useNextWord = (): number => {
  const [left, setLeft] = useState(() => msToNextWord(new Date()));
  useEffect(() => {
    const timer = setInterval(() => setLeft(msToNextWord(new Date())), 30_000);
    return () => clearInterval(timer);
  }, []);
  return left;
};
