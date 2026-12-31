import type { EnglishLevel } from '../../../types/learner';
import { LEVELS } from '../../../utils/learner';
import type { Mode } from '../types/verbs';

export const MODES: readonly Mode[] = ['easy', 'hard'];

/** sessionStorage key of the chosen mode (the account keeps it under `verbShuffle`). */
const SETTINGS_KEY = 'verb-shuffle:settings';

export type VerbSettings = { mode: Mode };

/** Before the player picks, the mode follows the English level: Easy up to intermediate, Hard from upper-intermediate. */
export const modeForLevel = (level: EnglishLevel): Mode => (LEVELS.indexOf(level) >= LEVELS.indexOf('upper-intermediate') ? 'hard' : 'easy');

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Exactly what the game keeps: the mode, nothing else. */
export const isVerbSettings = (raw: unknown): raw is VerbSettings =>
  isRecord(raw) && Object.keys(raw).length === 1 && MODES.includes(raw['mode'] as Mode);

/** The mode the tab picked; null when none was picked (or it can't be read). */
export const loadSettings = (storage: Storage = sessionStorage): VerbSettings | null => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
    return isVerbSettings(saved) ? saved : null;
  } catch {
    return null;
  }
};

export const saveSettings = (settings: VerbSettings, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked: the choice just won't survive a reload.
  }
};
