import { useAppStore } from '../store/appStore';
import { useDailyWord } from './useDailyWord';
import { useLastGame } from './useLastGame';
import { useMyProgress } from './useMyStats';
import { useReviewSummary } from './useReviewSummary';
import { useVisibleGames } from './useVisibleGames';

/** The top of the home page: who is signed in (their first name or nickname), the game they opened last, and today's progress, words to review and whether the word of the day is done. */
export const useHomeTop = () => {
  const signedIn = useAppStore((state) => state.auth.account !== null);
  const name = useAppStore((state) => state.profile.identity.firstName ?? state.profile.identity.nickname);
  const lastId = useLastGame();
  const progress = useMyProgress();
  const review = useReviewSummary();
  const games = useVisibleGames();
  const dailyWord = useDailyWord();
  return {
    signedIn,
    name,
    lastGame: games.find(({ id }) => id === lastId) ?? null,
    progress,
    /** Saved words due for review today; shown only once the player has saved some. */
    review: review && review.saved > 0 ? review : null,
    /** Today's word of the day once the player finished it (on any device), so the card stops offering it. */
    dailyWord,
  };
};
