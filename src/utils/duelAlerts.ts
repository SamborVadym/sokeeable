import type { DuelAlert, DuelAlertKind, DuelAlerts, SeenDuelAlerts } from '../types/duelAlerts';
import type { DuelRecordItem } from '../types/duelRecord';
import { duelItemState } from './duelRecord';
import { storageKey } from './storageKeys';

/** How often an open, visible tab asks whether a duel wants the player. */
export const DUEL_ALERTS_POLL_MS = 30_000;

/** The same while live signals reach the tab: they bring each change at once, and the clock only backs them up. */
export const DUEL_ALERTS_LIVE_POLL_MS = 120_000;

/** The latest decided duels read with each check (a duel that ends between two checks is among them). */
export const FINISHED_ALERTS_QUERY = { filter: 'finished', limit: 10, offset: 0 } as const;

/**
 * Whether a check reads the decided duels too. A duel ends only after it waited (on the player or on the other one), so
 * while nothing waits, nor did at the last check, there is nothing new to read; the first check (`before` null) and the
 * one after a round (a duel turn may have ended its duel) always read them.
 */
export const needsFinishedRead = (before: number | null, waiting: number, afterRound: boolean): boolean =>
  before === null || before > 0 || waiting > 0 || afterRound;

/** How many shown alerts a tab remembers; the oldest are forgotten first. */
const SEEN_LIMIT = 200;

/** On a tab's first check, a duel accepted within this long is still news (older ones are in the duel list). */
const ACCEPTED_NEWS_MS = 24 * 60 * 60 * 1000;

/**
 * Whether someone accepted the player's own duel, which now waits for the other player's turn. When the creator hasn't
 * played yet, the duel is their turn instead (`yourTurn` says so).
 */
const isAccepted = (item: DuelRecordItem): boolean =>
  item.role === 'creator' && item.joinedAt !== null && duelItemState(item) === 'waitingTurn';

/** Why a duel wants the player (null: it doesn't). */
export const duelAlertKind = (item: DuelRecordItem): DuelAlertKind | null => {
  const state = duelItemState(item);
  if (state === 'invited' || state === 'yourTurn') return state;
  if (isAccepted(item)) return 'accepted';
  return item.outcome ? 'finished' : null;
};

/** The player's own duels that someone accepted, of a waiting list. */
export const acceptedDuels = (items: readonly DuelRecordItem[]): DuelRecordItem[] => items.filter(isAccepted);

/** The key of a duel's alert: a new reason (the invitation was accepted, the duel ended) is a new alert. */
export const duelAlertKey = (item: Pick<DuelRecordItem, 'game' | 'id'>, kind: DuelAlertKind): string => `${item.game}:${item.id}:${kind}`;

const toAlert = (item: DuelRecordItem): DuelAlert | null => {
  const kind = duelAlertKind(item);
  return kind ? { key: duelAlertKey(item, kind), kind, item } : null;
};

/** Every alert of what was read: invitations and turns first (they wait on the player), then accepted and decided duels. */
export const duelAlertList = (alerts: DuelAlerts): DuelAlert[] =>
  [...alerts.incoming, ...alerts.accepted, ...alerts.finished].map(toAlert).filter((alert): alert is DuelAlert => alert !== null);

/** The alerts this tab hasn't shown yet. */
export const unseenAlerts = (alerts: readonly DuelAlert[], seen: readonly string[]): DuelAlert[] =>
  alerts.filter(({ key }) => !seen.includes(key));

/** `seen` with `keys` added (each once), keeping only the newest `SEEN_LIMIT`. */
export const addSeen = (seen: readonly string[], keys: readonly string[]): string[] => {
  const next = [...seen.filter((key) => !keys.includes(key)), ...keys];
  return next.slice(-SEEN_LIMIT);
};

const isSeen = (value: unknown): value is SeenDuelAlerts => {
  if (typeof value !== 'object' || value === null) return false;
  const { userId, keys } = value as Record<string, unknown>;
  return typeof userId === 'string' && Array.isArray(keys) && keys.every((key) => typeof key === 'string');
};

/** The alerts this tab showed to `userId`; null when it hasn't checked for them yet (or for someone else). */
export const loadSeenAlerts = (userId: string, storage: Storage = sessionStorage): readonly string[] | null => {
  try {
    const saved: unknown = JSON.parse(storage.getItem(storageKey('duel-alerts', storage)) ?? 'null');
    return isSeen(saved) && saved.userId === userId ? saved.keys : null;
  } catch {
    return null;
  }
};

export const saveSeenAlerts = (seen: SeenDuelAlerts, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(storageKey('duel-alerts', storage), JSON.stringify(seen));
  } catch {
    // Storage full or blocked: an alert may show once more after a reload.
  }
};

/**
 * What a tab counts as already shown the first time it checks: the duels decided before it opened (their results are in
 * the duel list) and duels accepted more than a day ago. Invitations and turns are not: the player hears about those
 * even if they came while the site was closed.
 */
export const firstSeen = (alerts: DuelAlerts, now: number = Date.now()): string[] => {
  const old = alerts.accepted.filter(({ joinedAt }) => now - Date.parse(joinedAt ?? '') > ACCEPTED_NEWS_MS);
  return duelAlertList({ ...alerts, incoming: [], accepted: old }).map(({ key }) => key);
};
