import { useAppStore } from '../store/appStore';
import { useLastGame } from './useLastGame';
import { useMyStats } from './useMyStats';
import { useReviewSummary } from './useReviewSummary';
import { useVisibleGames } from './useVisibleGames';

/** The top of the home page: who is signed in (their first name or nickname), the game they opened last, and today's progress and words to review. */
export const useHomeTop = () => {
  const signedIn = useAppStore((state) => state.auth.account !== null);
  const name = useAppStore((state) => state.profile.identity.firstName ?? state.profile.identity.nickname);
  const lastId = useLastGame();
  const stats = useMyStats();
  const review = useReviewSummary();
  const games = useVisibleGames();
  return {
    signedIn,
    name,
    lastGame: games.find(({ id }) => id === lastId) ?? null,
    progress: stats?.progress ?? null,
    /** Saved words due for review today; shown only once the player has saved some. */
    review: review && review.saved > 0 ? review : null,
  };
};
