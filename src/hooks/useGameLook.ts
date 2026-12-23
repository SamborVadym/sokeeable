import { createContext, use } from 'react';
import type { GameLook } from '../types/game';

/** The icon and colour of the game on this page. Set by `GameShell`; null outside a game page (a game's own tests). */
export const GameLookContext = createContext<GameLook | null>(null);

/** The current game's icon and colour, for its title (`GameTitle`). */
export const useGameLook = () => use(GameLookContext);
