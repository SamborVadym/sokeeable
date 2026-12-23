import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { useAppStore } from '../store/appStore';
import { cameFrom, GAMES_PAGE } from '../utils/pageTrail';
import { REPORT_PATH } from '../utils/siteMenu';

/** Notes every page the tab opens in the store's trail, so a game page knows where the player came from. Run once by `useApp`. */
export const usePageTrailSync = () => {
  const { pathname, search } = useLocation();
  const notePage = useAppStore((state) => state.notePage);
  useEffect(() => notePage(`${pathname}${search}`), [pathname, search, notePage]);
};

/**
 * Where a game's back link leads from its start screen: the page the player opened the game from (Games, Home,
 * Statistics, a duel list…), read once when the game page opens, or the Games page when there was none on the site.
 */
export const useCameFrom = (gamePath: string): string => {
  const [from] = useState(() => cameFrom(useAppStore.getState().pageTrail, gamePath, [REPORT_PATH]) ?? GAMES_PAGE);
  return from;
};
