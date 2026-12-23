import { GAMES } from '../data/games';
import { useAppStore } from '../store/appStore';
import { useLastGame } from './useLastGame';
import { useMyStats } from './useMyStats';

/** The top of the home page: who is signed in (their first name or nickname), the game they opened last, and today's progress. */
export const useHomeTop = () => {
  const signedIn = useAppStore((state) => state.auth.account !== null);
  const name = useAppStore((state) => state.profile.identity.firstName ?? state.profile.identity.nickname);
  const lastId = useLastGame();
  const stats = useMyStats();
  return {
    signedIn,
    name,
    lastGame: GAMES.find(({ id }) => id === lastId) ?? null,
    progress: stats?.progress ?? null,
  };
};
