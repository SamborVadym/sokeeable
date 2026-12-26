import type { DailyGoal, Settings, Theme } from '../types/settings';
import { DEFAULT_LANGUAGE, parseLanguage } from './i18n';
import { DEFAULT_LEVEL, parseLevel } from './learner';
import { storageKey } from './storageKeys';

/** The daily goals people can pick. Keep in step with `handle_new_user` in the database (sign-up). */
export const DAILY_GOALS: readonly DailyGoal[] = [5, 10, 15];

/** A daily goal the app offers. */
export const isDailyGoal = (value: unknown): value is DailyGoal => DAILY_GOALS.includes(value as DailyGoal);

/** A daily goal from a form's value; anything else is the default. */
export const parseDailyGoal = (value: unknown): DailyGoal => {
  const goal = typeof value === 'string' ? Number(value) : value;
  return isDailyGoal(goal) ? goal : DEFAULT_SETTINGS.dailyGoal;
};

export const DEFAULT_SETTINGS: Settings = { theme: 'dark', language: DEFAULT_LANGUAGE, level: DEFAULT_LEVEL, dailyGoal: 10 };

/** Keeps only valid values, so a hand-edited or old stored value can't break the page. */
export const parseSettings = (raw: unknown): Settings => {
  const value = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const theme = value['theme'] === 'light' || value['theme'] === 'dark' ? value['theme'] : DEFAULT_SETTINGS.theme;
  const dailyGoal = isDailyGoal(value['dailyGoal']) ? value['dailyGoal'] : DEFAULT_SETTINGS.dailyGoal;
  return { theme, language: parseLanguage(value['language']), level: parseLevel(value['level']), dailyGoal };
};

/** Browser storage is sessionStorage only (it is gone when the tab closes); only the sign-in is kept in localStorage. */
export const loadSettings = (storage: Storage = sessionStorage): Settings => {
  try {
    return parseSettings(JSON.parse(storage.getItem(storageKey('settings', storage)) ?? 'null'));
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = (settings: Settings, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(storageKey('settings', storage), JSON.stringify(settings));
  } catch {
    // Storage full or blocked: the settings just won't survive a reload.
  }
};

/** The `theme-color` of the browser bar for each theme (the page background). */
const THEME_COLORS: Readonly<Record<Settings['theme'], string>> = { dark: '#0f172a', light: '#f8fafc' };

/**
 * iPhone Safari keeps the colour it took for the strip behind its address bar (see `.browser-bar-sample` in
 * `index.css`), so after a theme change the sample is made a pixel taller for two frames, which makes Safari read it again.
 */
const refreshBrowserBarSample = (root: HTMLElement): void => {
  if (root.dataset['theme'] === undefined) return;
  root.dataset['barSample'] = 'refresh';
  requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset['barSample']));
};

/** Puts the settings on the page: theme attribute, browser bar colour and the document language. */
export const applySettings = (settings: Settings, root: HTMLElement = document.documentElement): void => {
  const themeChanged = root.dataset['theme'] !== settings.theme;
  if (themeChanged) refreshBrowserBarSample(root);
  root.dataset['theme'] = settings.theme;
  root.lang = settings.language;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[settings.theme]);
};

/** A theme the app knows. */
export const isTheme = (value: unknown): value is Theme => value === 'dark' || value === 'light';
