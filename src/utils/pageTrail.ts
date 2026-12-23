/** How many of the last pages of the tab are remembered (enough to skip the pages of the game that is open). */
export const TRAIL_LENGTH = 10;

/** The pages a game's back link leads to when the player came from nowhere on the site (a shared link, a reload). */
export const GAMES_PAGE = '/games';

/** The trail with `page` (a path and query) added last; the same page twice in a row counts once. */
export const addToTrail = (trail: readonly string[], page: string): readonly string[] =>
  trail.at(-1) === page ? trail : [...trail, page].slice(-TRAIL_LENGTH);

/** Whether `page` (a path, maybe with a query or hash) is `path` or a page below it. */
export const isUnder = (page: string, path: string): boolean => {
  const [pathname = ''] = page.split(/[?#]/);
  return pathname === path || pathname.startsWith(`${path}/`);
};

/**
 * The page the player came to a game from: the latest page in the trail that is neither the game's own (its round,
 * a duel) nor one of `skip` (the bug report form, which leads back to the game anyway). Null when there is none.
 */
export const cameFrom = (trail: readonly string[], gamePath: string, skip: readonly string[] = []): string | null =>
  trail.findLast((page) => !isUnder(page, gamePath) && !skip.some((path) => isUnder(page, path))) ?? null;
