import type { ListenKind, ListenSettings } from '../types/listen';

export const KINDS: readonly ListenKind[] = ['word', 'sentence'];

export const DEFAULT_SETTINGS: ListenSettings = { kind: 'word', clues: false };

/** sessionStorage key of the settings (the account keeps them under `listenAndType`). */
export const SETTINGS_KEY = 'listen-and-type:settings';

/** sessionStorage key of what the tab dealt lately (`src/utils/recentPicks.ts`). */
export const RECENT_KEY = 'listen-and-type:recent';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Exactly what the game keeps: words or sentences and the clues switch, nothing else. */
export const isListenSettings = (raw: unknown): raw is ListenSettings =>
  isRecord(raw) && Object.keys(raw).length === 2 && KINDS.includes(raw['kind'] as ListenKind) && typeof raw['clues'] === 'boolean';

/** The settings kept in this tab; the defaults when there are none or they can't be read. */
export const loadSettings = (storage: Storage = sessionStorage): ListenSettings => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(SETTINGS_KEY) ?? 'null');
    return isListenSettings(saved) ? saved : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = (settings: ListenSettings, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage full or blocked: the choice just won't survive a reload.
  }
};
