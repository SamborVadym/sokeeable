import type { TrailEntry } from '../types/pageTrail';

/** How many of the tab's last pages are remembered. */
export const TRAIL_LENGTH = 50;

/** Where a game's back link leads when the player came from nowhere on the site (a shared link, a reload). */
export const GAMES_PAGE = '/games';

/**
 * The trail after a page change, kept in step with the browser's history: a new page goes on top, a replaced one
 * takes the top's place (`how`: the router's PUSH, REPLACE or POP), and going back or forward to a page in the trail drops what was above it. A page that
 * isn't in the trail (the first page, or one from before a reload) starts it again. The same entry twice changes nothing.
 */
export const moveTrail = (trail: readonly TrailEntry[], entry: TrailEntry, how: string): readonly TrailEntry[] => {
  if (trail.at(-1)?.key === entry.key) return trail;
  if (how === 'PUSH') return [...trail, entry].slice(-TRAIL_LENGTH);
  if (how === 'REPLACE') return [...trail.slice(0, -1), entry];
  const at = trail.findIndex(({ key }) => key === entry.key);
  return at === -1 ? [entry] : trail.slice(0, at + 1);
};

/** Whether `page` (a path, maybe with a query or hash) is `path` or a page below it. */
export const isUnder = (page: string, path: string): boolean => {
  const [pathname = ''] = page.split(/[?#]/);
  return pathname === path || pathname.startsWith(`${path}/`);
};

/**
 * The nearest earlier page of the trail that `wanted` accepts, and how many steps back in the history it is. `current`
 * is the open page's key; when it isn't in the trail yet (the first render of a new page), the trail's top counts as
 * the page before it. Null when no earlier page fits.
 */
export const stepsBack = (
  trail: readonly TrailEntry[],
  current: string,
  wanted: (page: string) => boolean,
): { page: string; steps: number } | null => {
  const here = trail.findIndex(({ key }) => key === current);
  const top = here === -1 ? trail.length : here;
  for (let at = top - 1; at >= 0; at -= 1) {
    const { page } = trail[at] as TrailEntry;
    if (wanted(page)) return { page, steps: top - at };
  }
  return null;
};
