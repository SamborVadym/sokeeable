import { HELPERS } from '../data/helpers';
import type { AchievementState } from '../types/achievements';
import type { HelperId } from '../types/mascot';
import { storageKey } from './storageKeys';

export const isHelperId = (value: unknown): value is HelperId => HELPERS.some(({ id }) => id === value);

/** The helpers the player has: Kee always, each animal once its badge reached the level. */
export const unlockedHelpers = (states: readonly AchievementState[]): HelperId[] =>
  HELPERS.filter(
    ({ unlock }) => unlock === null || (states.find(({ achievement }) => achievement.id === unlock.badge)?.level ?? 0) >= unlock.level,
  ).map(({ id }) => id);

/** The helper to show: the picked one while it is unlocked, else Kee (results deleted, signed out, not read yet). */
export const helperToShow = (picked: HelperId, unlocked: readonly HelperId[]): HelperId => (unlocked.includes(picked) ? picked : 'kee');

/** The helper picked in this tab (sessionStorage only; the account keeps it under `helper`); Kee when there is none. */
export const loadHelper = (storage: Storage = sessionStorage): HelperId => {
  try {
    const saved = storage.getItem(storageKey('helper', storage));
    return isHelperId(saved) ? saved : 'kee';
  } catch {
    return 'kee';
  }
};

export const saveHelper = (id: HelperId, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(storageKey('helper', storage), id);
  } catch {
    // Storage full or blocked: the pick just won't survive a reload.
  }
};
