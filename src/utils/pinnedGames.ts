import type { GameId } from '../types/game';
import { storageKey } from './storageKeys';
import { GAME_IDS } from './totals';

/** How many games the home page shows when fewer are pinned; the rest are on the Games page (`/games`). */
const HOME_GAME_COUNT = 3;

/**
 * Pinned games exactly as the app keeps them: known ids, each once, in the registry's order. Anything else (an old or
 * hand-edited value) is not used, so a saved value always means the same list here.
 */
export const isPinnedGames = (value: unknown): value is readonly GameId[] => {
  if (!Array.isArray(value)) return false;
  const indexes = value.map((id) => GAME_IDS.indexOf(id as GameId));
  return indexes.every((index, i) => index >= 0 && (i === 0 || index > (indexes[i - 1] as number)));
};

/** Pins `id`, or unpins it when it is pinned; the list stays in the registry's order. */
export const togglePinned = (pinned: readonly GameId[], id: GameId): GameId[] => {
  const next = pinned.includes(id) ? pinned.filter((other) => other !== id) : [...pinned, id];
  return GAME_IDS.filter((other) => next.includes(other));
};

/** The games with the pinned ones first; each part keeps the registry's order. */
export const pinnedFirst = <T extends { id: GameId }>(games: readonly T[], pinned: readonly GameId[]): T[] => [
  ...games.filter(({ id }) => pinned.includes(id)),
  ...games.filter(({ id }) => !pinned.includes(id)),
];

/** The home page's games: every pinned game, filled up to `HOME_GAME_COUNT` with the first others. */
export const homeGames = <T extends { id: GameId }>(games: readonly T[], pinned: readonly GameId[]): T[] =>
  pinnedFirst(games, pinned).slice(0, Math.max(HOME_GAME_COUNT, pinned.length));

/** The games pinned in this tab (sessionStorage only; the account keeps them under `pinnedGames`). */
export const loadPinnedGames = (storage: Storage = sessionStorage): readonly GameId[] => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(storageKey('pinned-games', storage)) ?? '[]');
    return isPinnedGames(saved) ? saved : [];
  } catch {
    return [];
  }
};

export const savePinnedGames = (pinned: readonly GameId[], storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(storageKey('pinned-games', storage), JSON.stringify(pinned));
  } catch {
    // Storage full or blocked: the pins just won't survive a reload.
  }
};
