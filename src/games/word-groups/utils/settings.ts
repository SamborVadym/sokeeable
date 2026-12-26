import type { GroupSize } from '../types/groups';

export const SIZES: readonly GroupSize[] = [3, 4];

export const DEFAULT_SIZE: GroupSize = 4;

/** sessionStorage key of the chosen size (the account keeps it under `wordGroups`). */
export const SETTINGS_KEY = 'word-groups:settings';

/** sessionStorage key of the puzzles the tab dealt lately (`src/utils/recentPicks.ts`). */
export const RECENT_KEY = 'word-groups:recent';

export type GroupSettings = { size: GroupSize };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Exactly what the game keeps: the size, nothing else. */
export const isGroupSettings = (raw: unknown): raw is GroupSettings =>
  isRecord(raw) && Object.keys(raw).length === 1 && SIZES.includes(raw['size'] as GroupSize);

/** The settings kept in this tab; the defaults when there are none or they can't be read. */
export const loadSettings = (storage: Storage = sessionStorage): GroupSettings => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
    return isGroupSettings(saved) ? saved : { size: DEFAULT_SIZE };
  } catch {
    return { size: DEFAULT_SIZE };
  }
};

export const saveSettings = (settings: GroupSettings, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked: the choice just won't survive a reload.
  }
};
