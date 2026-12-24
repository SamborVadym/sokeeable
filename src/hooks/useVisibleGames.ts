import { GAMES, type GameEntry } from '../data/games';
import { visibleGames } from '../utils/visibleGames';
import { useMistakeCount } from './useMistakeCount';

/** The games this player sees: My mistakes only when signed in with mistakes to put right. */
export const useVisibleGames = (): readonly GameEntry[] => visibleGames(GAMES, useMistakeCount()?.total ?? null);
