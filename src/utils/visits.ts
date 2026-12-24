import type { GameId } from '../types/game';
import type { MessageKey } from '../types/i18n';
import type { Device, VisitCount, VisitDay, VisitHour, VisitPeriod, VisitReport } from '../types/visits';
import { GAME_IDS } from './totals';

/** The periods of the Visits page, in days; 30 to start with. */
export const VISIT_PERIODS: readonly VisitPeriod[] = [7, 30, 90];
export const DEFAULT_VISIT_PERIOD: VisitPeriod = 30;

/** The address of the owner's Visits page. */
export const VISITS_PATH = '/visits';

/** The site's own pages that are counted by name (a game is counted by its id). */
const SITE_PAGES = ['home', 'games', 'stats', 'duels', 'profile', 'privacy', 'report-bug', 'visits'] as const;

/**
 * What is counted for an address: a page's name or a game's id, never the rest of the address (a duel's id, a word),
 * and 'other' for anything else (a mistyped address).
 */
export const pageOf = (pathname: string): string => {
  const first = pathname.split('/').find((part) => part !== '') ?? 'home';
  if ((SITE_PAGES as readonly string[]).includes(first) || (GAME_IDS as readonly string[]).includes(first)) return first;
  return 'other';
};

/** A phone (a touch screen under 640 px on its short side), a tablet (a bigger touch screen) or a computer. */
export const deviceOf = (width: number, height: number, touch: boolean): Device => {
  if (!touch) return 'computer';
  return Math.min(width, height) < 640 ? 'phone' : 'tablet';
};

/**
 * Whether the first page of a visit came from a shared link: a shared result (`from=share`, or `skip=` on links
 * shared before that marker) or a duel's link (`/<game>/duel/<id>`).
 */
export const isSharedLink = (pathname: string, search: string): boolean => {
  const params = new URLSearchParams(search);
  return params.get('from') === 'share' || params.has('skip') || pathname.split('/').includes('duel');
};

/** Browsers driven by a program (tests, crawlers) say so; their visits aren't counted. */
export const isAutomated = (nav: Pick<Navigator, 'webdriver'>): boolean => nav.webdriver === true;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
};
const listOf = <T>(value: unknown, parse: (item: unknown) => T | null): T[] | null => {
  if (!Array.isArray(value)) return null;
  const items = value.map(parse);
  return items.every((item) => item !== null) ? (items as T[]) : null;
};

const parseDay = (item: unknown): VisitDay | null => {
  if (!isRecord(item) || typeof item['day'] !== 'string') return null;
  // A day from before people were counted has none.
  const people = item['people'] === undefined ? 0 : count(item['people']);
  const visits = count(item['visits']);
  const pages = count(item['pages']);
  const rounds = count(item['rounds']);
  if (people === null || visits === null || pages === null || rounds === null) return null;
  return { day: item['day'], people, visits, pages, rounds };
};

const parseCount = (item: unknown): VisitCount | null => {
  if (!isRecord(item) || typeof item['key'] !== 'string') return null;
  const value = count(item['count']);
  return value === null ? null : { key: item['key'], count: value };
};

const parseHour = (item: unknown): VisitHour | null => {
  if (!isRecord(item)) return null;
  const hour = count(item['hour']);
  const value = count(item['count']);
  return hour === null || hour > 23 || value === null ? null : { hour, count: value };
};

/** The database's reply as the owner's statistics; null when it isn't one. */
export const parseVisitReport = (raw: unknown): VisitReport | null => {
  if (!isRecord(raw)) return null;
  const days = listOf(raw['days'], parseDay);
  const pages = listOf(raw['pages'], parseCount);
  const rounds = listOf(raw['rounds'], parseCount);
  const entries = listOf(raw['entries'], parseCount);
  const devices = listOf(raw['devices'], parseCount);
  const hours = listOf(raw['hours'], parseHour);
  const shared = count(raw['shared']);
  if (!days || !pages || !rounds || !entries || !devices || !hours || shared === null) return null;
  return { days, pages, rounds, entries, devices, shared, hours };
};

/** The period's totals: people (the days' counts added up), visits, pages opened, rounds finished. */
export const visitTotals = (days: readonly VisitDay[]): Omit<VisitDay, 'day'> =>
  days.reduce(
    (sum, day) => ({
      people: sum.people + day.people,
      visits: sum.visits + day.visits,
      pages: sum.pages + day.pages,
      rounds: sum.rounds + day.rounds,
    }),
    { people: 0, visits: 0, pages: 0, rounds: 0 },
  );

/** Every hour of the day, 0 to 23, with the hours that had no visit as 0. */
export const allHours = (hours: readonly VisitHour[]): VisitHour[] =>
  Array.from({ length: 24 }, (_, hour) => ({ hour, count: hours.find((item) => item.hour === hour)?.count ?? 0 }));

/** A bar's width as a share of the biggest value, in percent (0 when every value is 0). */
export const barPercent = (value: number, max: number): number => (max > 0 ? Math.round((value / max) * 100) : 0);

/** The text key of a counted page or game. */
export const pageLabelKey = (key: string): MessageKey => {
  if ((GAME_IDS as readonly string[]).includes(key)) return `game.${key as GameId}.title`;
  if ((SITE_PAGES as readonly string[]).includes(key)) return `visits.page.${key as (typeof SITE_PAGES)[number]}`;
  return 'visits.page.other';
};

/** The text key of a device. */
export const deviceLabelKey = (key: string): MessageKey =>
  key === 'phone' || key === 'tablet' || key === 'computer' ? `visits.device.${key}` : 'visits.page.other';

/** A Kyiv day ("2026-12-23") as a short date in the interface language ("Wed, 23 Dec"). */
export const formatVisitDay = (day: string, language: string): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(language, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A soft amber bar across the first `percent` of a table cell, behind its number. */
export const barBackground = (percent: number): { backgroundImage: string } => ({
  backgroundImage: `linear-gradient(to right, rgb(251 191 36 / 0.3) ${percent}%, transparent ${percent}%)`,
});
