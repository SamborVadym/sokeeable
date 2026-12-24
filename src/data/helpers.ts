import type { Helper } from '../types/mascot';

/**
 * Kee and the animal friends a badge unlocks, from the easiest to get to the rarest (Vadym, 2026-12-24). The picked one
 * talks to the player on the home page and every end screen; the logo, the header and the site's messages stay Kee.
 */
export const HELPERS: readonly Helper[] = [
  { id: 'kee', unlock: null },
  { id: 'cat', unlock: { badge: 'explorer', level: 1 } },
  { id: 'bunny', unlock: { badge: 'speed', level: 1 } },
  { id: 'beagle', unlock: { badge: 'wordHunter', level: 1 } },
  { id: 'owl', unlock: { badge: 'nightOwl', level: 1 } },
  { id: 'fox', unlock: { badge: 'trapRuns', level: 1 } },
  { id: 'lion', unlock: { badge: 'duelist', level: 1 } },
  { id: 'turtle', unlock: { badge: 'streak', level: 3 } },
];
