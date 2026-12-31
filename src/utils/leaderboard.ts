import type { DailyBoard } from '../types/dailyBoard';
import type { Board, BoardEntry, BoardGame, BoardMe, BoardPeriod, BoardQuery, BoardStatus, PointsBoard } from '../types/leaderboard';

export const BOARD_PERIODS: readonly BoardPeriod[] = ['today', 'week', 'all'];

/** Each game's boards: the choices of its filters (the first is the default) and the route of the game. */
export const BOARD_GAMES: Readonly<Record<BoardGame, { path: string; a: readonly number[]; b: readonly number[] }>> = {
  'word-builder': { path: '/word-builder', a: [3, 1, 5], b: [3, 4, 5] },
  'typing-test': { path: '/typing-speed-test', a: [60, 30, 45], b: [3] },
  // One board: the best streak of right answers in a row.
  'english-traps': { path: '/english-traps', a: [0], b: [0] },
  'grammar-quiz': { path: '/grammar-quiz', a: [0], b: [0] },
  'sentence-builder': { path: '/sentence-builder', a: [0], b: [0] },
  // One board: the fastest time (lower is better).
  'memory-match': { path: '/memory-match', a: [0], b: [0] },
  // One board: the best score of a round.
  'word-dice': { path: '/word-dice', a: [0], b: [0] },
  // One board: the most right answers in a round.
  'swipe-cards': { path: '/swipe-cards', a: [0], b: [0] },
  // One board: the game's points added up over the period (the same points as the weekly league).
  'guess-the-word': { path: '/guess-the-word', a: [0], b: [0] },
  'listen-and-type': { path: '/listen-and-type', a: [0], b: [0] },
  'phrasal-verbs': { path: '/phrasal-verbs', a: [0], b: [0] },
  'irregular-verbs': { path: '/irregular-verbs', a: [0], b: [0] },
  'word-groups': { path: '/word-groups', a: [0], b: [0] },
  'tense-detective': { path: '/tense-detective', a: [0], b: [0] },
  'verb-shuffle': { path: '/verb-shuffle', a: [0], b: [0] },
};

/** The boards that add up a game's points over the period (their card says how the points are earned). */
const POINTS_BOARDS: readonly BoardGame[] = ['guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups', 'tense-detective', 'verb-shuffle'];
export const isPointsBoard = (game: BoardGame): game is PointsBoard => POINTS_BOARDS.includes(game);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const num = (value: unknown): number | null => {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
};
const text = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);

const parseEntry = (raw: unknown): BoardEntry | null => {
  if (!isRecord(raw)) return null;
  const place = num(raw['place']);
  const score = num(raw['score']);
  if (place === null || score === null) return null;
  return { place, score, name: text(raw['name']), avatar: text(raw['avatar']), me: raw['me'] === true };
};

const parseMe = (raw: unknown): BoardMe | null => {
  if (!isRecord(raw)) return null;
  const place = num(raw['place']);
  const score = num(raw['score']);
  if (place === null || score === null) return null;
  return { place, score, above: num(raw['above']), change: num(raw['change']) };
};

/** The database's reply as a board; null when it isn't one. */
export const parseBoard = (raw: unknown): Board | null => {
  if (!isRecord(raw) || !Array.isArray(raw['top'])) return null;
  const total = num(raw['total']);
  if (total === null) return null;
  return {
    total,
    top: raw['top'].map(parseEntry).filter((entry): entry is BoardEntry => entry !== null),
    me: parseMe(raw['me']),
  };
};

/**
 * How much more the player needs to pass the next one (a tie keeps the earlier result ahead, so it takes more):
 * one more word, or 0.1 wpm more; on Memory Match (lower is better) 0.1 s faster. Null at the top.
 */
export const scoreToPass = (game: BoardGame, me: BoardMe): number | null => {
  if (me.above === null) return null;
  if (game === 'memory-match') return Math.round((me.score - me.above) * 10 + 1) / 10;
  return game !== 'typing-test' ? me.above - me.score + 1 : Math.round((me.above - me.score) * 10 + 1) / 10;
};

/** The database's `daily_board` reply; null when it isn't one. */
export const parseDailyBoard = (raw: unknown): DailyBoard | null => {
  const board = parseBoard(raw);
  if (!board || !isRecord(raw)) return null;
  const day = text(raw['day']);
  const number = num(raw['number']);
  return day && number !== null ? { ...board, day, number } : null;
};

/**
 * Where a board's button goes: straight into a round of the game (`?play=round`), never its start page, set up by the
 * board's filters (the player's saved settings stay as they are): Word Builder by round length and shortest word, the
 * Typing Test by test length (its countdown starts at once).
 */
export const boardPlayLink = ({ game, a, b }: Pick<BoardQuery, 'game' | 'a' | 'b'>): string => {
  const { path } = BOARD_GAMES[game];
  if (game === 'word-builder') return `${path}?play=round&minutes=${a}&min=${b}`;
  return game === 'typing-test' ? `${path}?seconds=${a}&play=round` : `${path}?play=round`;
};

/** Loading until this player's answer for this query is in, then ready, or failed when the board couldn't be read. */
export const boardStatus = (fresh: boolean, board: unknown): BoardStatus => {
  if (!fresh) return 'loading';
  return board ? 'ready' : 'failed';
};

/** Which text the board's button shows: climb to the place above, to the top, or start playing. */
export const climbKey = (
  hasResult: boolean,
  hasAbove: boolean,
  game?: BoardGame,
): 'stats.climb' | 'stats.climbFaster' | 'stats.climbTop' | 'stats.climbStart' => {
  if (!hasResult) return 'stats.climbStart';
  if (!hasAbove) return 'stats.climbTop';
  return game === 'memory-match' ? 'stats.climbFaster' : 'stats.climb';
};

/** What the daily board says about the viewer's place. */
export const dailyRankKey = (hasPlace: boolean, signedIn: boolean): 'dailyBoard.rank' | 'dailyBoard.notPlayed' | 'dailyBoard.signIn' => {
  if (hasPlace) return 'dailyBoard.rank';
  return signedIn ? 'dailyBoard.notPlayed' : 'dailyBoard.signIn';
};
