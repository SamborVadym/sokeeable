import { useState } from 'react';

/** "Start a new duel": whether the question of which game to play it in is open. */
export const useNewDuel = () => {
  const [picking, setPicking] = useState(false);
  return { picking, pick: () => setPicking(true), close: () => setPicking(false) };
};
