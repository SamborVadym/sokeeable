import { useCallback, useState } from 'react';
import type { CreatedDuel, DuelCreateState } from '../types/duelLimit';

/**
 * "Challenge a friend" in every duel game: makes the duel, then opens it; otherwise says why it wasn't made (today's
 * duels used up, with the number of duels a day, or another failure).
 */
export const useDuelCreation = () => {
  const [state, setState] = useState<DuelCreateState>('idle');
  const [limit, setLimit] = useState<number | null>(null);

  const create = useCallback(async (make: () => Promise<CreatedDuel>, open: (id: string) => void) => {
    setState('creating');
    const made = await make();
    if (made && 'id' in made) {
      setState('idle');
      open(made.id);
    } else if (made) {
      setLimit(made.limit);
      setState('limit');
    } else {
      setState('failed');
    }
  }, []);

  return { state, limit, create };
};
