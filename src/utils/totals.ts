import type { GameId } from '../types/game';
import type { PersonalRecords } from '../types/stats';

/** Every game, in the home page's order (shell code can't import the registry, which loads the games). */
export const GAME_IDS: readonly GameId[] = [
  'word-builder',
  'typing-speed-test',
  'grammar-quiz',
  'english-traps',
  'sentence-builder',
  'memory-match',
  'picture-match',
  'word-dice',
  'swipe-cards',
  'guess-the-word',
  'listen-and-type',
  'phrasal-verbs',
  'irregular-verbs',
  'word-groups',
  'tense-detective',
  'verb-shuffle',
  'my-mistakes',
];

const count = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Reads a list of `{ [keyName]: n, [valueName]: n }` rows; null when any row is not one. */
const pairs = <A extends string, B extends string>(raw: unknown, first: A, second: B): ReadonlyArray<Record<A | B, number>> | null => {
  if (!Array.isArray(raw)) return null;
  const rows: Record<A | B, number>[] = [];
  for (const item of raw) {
    if (!isRecord(item)) return null;
    const a = count(item[first]);
    const b = count(item[second]);
    if (a === null || b === null) return null;
    rows.push({ [first]: a, [second]: b } as Record<A | B, number>);
  }
  return rows;
};

/** `{ <game id>: n }` as the games played, in the home page's order; unknown games are left out, null when a count is bad. */
const playedGames = (raw: unknown): PersonalRecords['games'] | null => {
  if (!isRecord(raw)) return null;
  const games: { game: GameId; count: number }[] = [];
  for (const game of GAME_IDS) {
    if (raw[game] === undefined) continue;
    const played = count(raw[game]);
    if (played === null) return null;
    if (played > 0) games.push({ game, count: played });
  }
  return games;
};

/** A record that may not be set yet (null); undefined when it is neither null nor a count. */
const optionalCount = (value: unknown): number | null | undefined => (value === null ? null : (count(value) ?? undefined));

/** `my_totals()`'s answer as the player's records; null when it isn't one. */
export const parseTotals = (raw: unknown): PersonalRecords | null => {
  if (!isRecord(raw)) return null;
  const rounds = count(raw['rounds']);
  const tests = count(raw['tests']);
  const wordsFound = count(raw['words_found']);
  const bestWords = pairs(raw['best_words'], 'minutes', 'words');
  const bestWpm = pairs(raw['best_wpm'], 'seconds', 'wpm');
  const games = playedGames(raw['games']);
  const memoryFastestMs = optionalCount(raw['memory_fastest_ms']);
  const diceBest = optionalCount(raw['dice_best']);
  if (rounds === null || tests === null || wordsFound === null || !bestWords || !bestWpm || !games) return null;
  if (memoryFastestMs === undefined || diceBest === undefined) return null;
  return { rounds, tests, wordsFound, bestWords, bestWpm, games, memoryFastestMs, diceBest };
};

/** Milliseconds as seconds cut to one decimal, as Memory Match's clock shows them. */
export const tenthsOfSecond = (ms: number): number => Math.floor(ms / 100) / 10;
