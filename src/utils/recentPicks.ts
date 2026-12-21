/**
 * What a game dealt lately in this tab (big words, card ids...), oldest first, so the next pick can skip it. Random
 * picks alone repeat soon: from 175 words a repeat is likely after about 15 rounds. Signed in, the database also
 * looks at the account's own rounds; this list covers signed-out play and the bundled fallback.
 */

/** More than any game's bank holds, so a whole cycle fits. */
export const RECENT_LIMIT = 400;

/** The tab's list under `key` (a game's `<id>:recent` key), oldest first. */
export const readRecent = (key: string, storage: Storage = sessionStorage): string[] => {
  try {
    const value: unknown = JSON.parse(storage.getItem(key) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
};

/** The list with `items` moved to its end (the newest), cut to `limit`. */
export const withRecent = (recent: readonly string[], items: readonly string[], limit = RECENT_LIMIT): string[] => {
  const added = new Set(items);
  return [...recent.filter((item) => !added.has(item)), ...added].slice(-limit);
};

/** Adds `items` to the tab's list under `key`. */
export const rememberRecent = (key: string, items: readonly string[], storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(key, JSON.stringify(withRecent(readRecent(key, storage), items)));
  } catch {
    // Storage blocked or full: picks are just random again.
  }
};

/**
 * `items` in the order to deal them: those not in `recent` first, in random order, then the rest from the one dealt
 * longest ago. Taking the first n gives n fresh items while there are any.
 */
export const freshFirst = <T extends string>(items: readonly T[], recent: readonly string[], random: () => number): T[] => {
  const position = new Map(recent.map((item, index) => [item, index]));
  const keyed = items.map((item) => ({ item, at: position.get(item) ?? -1, tie: random() }));
  keyed.sort((a, b) => a.at - b.at || a.tie - b.tie);
  return keyed.map(({ item }) => item);
};

/** One item: a random one not in `recent`, else the one dealt longest ago. */
export const pickFresh = <T extends string>(items: readonly T[], recent: readonly string[], random: () => number): T => {
  const [first] = freshFirst(items, recent, random);
  if (first === undefined) throw new Error('Cannot pick from an empty list');
  return first;
};
