import type { ClassGame, ClassGameEntry, ClassGameName, ClassPlayer, ClassStatus, ClassTurn, ClassView } from '../types/classGame';
import type { Translate } from '../types/i18n';
import type { ClassInvite } from '../types/live';
import { parseTurnAway } from './turnAway';

/** The games a teacher can play with a class, and their routes (the shell can't import the games' registry). */
const CLASS_GAMES: readonly ClassGameName[] = ['word-dice', 'swipe-cards', 'word-builder', 'memory-match'];
const CLASS_GAME_PATH: Record<ClassGameName, string> = { 'word-dice': '/word-dice', 'swipe-cards': '/swipe-cards', 'word-builder': '/word-builder',
  'memory-match': '/memory-match',
};

/** How often an open class page reads the game again while students join or play. */
export const CLASS_POLL_MS = 4000;

/** The same while live signals reach the page: they bring each change at once, and the clock only backs them up. */
export const CLASS_LIVE_POLL_MS = 15_000;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() !== '' ? value : null);

const STATUSES: readonly ClassStatus[] = ['lobby', 'playing', 'done', 'expired'];
const TURNS: readonly ClassTurn[] = ['ready', 'playing', 'done', 'missed'];
const gameOf = (value: unknown): ClassGameName | undefined => CLASS_GAMES.find((game) => game === value);
const statusOf = (value: unknown): ClassStatus | undefined => STATUSES.find((status) => status === value);

/** A class game id from the page's query: only something shaped like a uuid, so a broken link never reaches the server. */
export const classIdFrom = (value: string | null): string | null =>
  value !== null && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value.toLowerCase() : null;

/** The link of a class game: this page's address with `?class=<id>` (the game's route, wherever the site is served). */
export const classLink = (pageHref: string, id: string): string => {
  const url = new URL(pageHref);
  url.search = `?class=${encodeURIComponent(id)}`;
  url.hash = '';
  return url.toString();
};

const parsePlayer = (raw: unknown): ClassPlayer | null => {
  if (!isRecord(raw)) return null;
  const turn = TURNS.find((value) => value === raw['turn']);
  if (!turn) return null;
  return {
    name: text(raw['name']),
    avatar: text(raw['avatar']),
    guest: raw['guest'] === true,
    me: raw['me'] === true,
    turn,
    score: count(raw['score']),
    detail: count(raw['detail']),
    place: count(raw['place']),
    away: parseTurnAway(raw['away']),
  };
};

/** A class game from `get_class_game` (or `join_class_game`, `start_class_game`); null when there is none or the reply isn't one. */
export const parseClassGame = (raw: unknown): ClassGame | null => {
  if (!isRecord(raw)) return null;
  const id = text(raw['id']);
  const game = gameOf(raw['game']);
  const status = statusOf(raw['status']);
  const createdAt = text(raw['created_at']);
  const players = Array.isArray(raw['players']) ? raw['players'].map(parsePlayer) : null;
  if (!id || !game || !status || !createdAt || !players || players.some((player) => player === null)) return null;
  const teacher = raw['teacher'];
  return {
    id,
    game,
    status,
    me: raw['me'] === 'teacher' || raw['me'] === 'player' ? raw['me'] : null,
    teacher: isRecord(teacher) ? { name: text(teacher['name']), avatar: text(teacher['avatar']) } : null,
    createdAt,
    startedAt: text(raw['started_at']),
    startUntil: text(raw['start_until']),
    max: count(raw['max']) ?? 30,
    count: count(raw['count']) ?? players.length,
    players: players as ClassPlayer[],
    next: classIdFrom(text(raw['next'])),
  };
};

const parseEntry = (raw: unknown): ClassGameEntry | null => {
  if (!isRecord(raw)) return null;
  const id = text(raw['id']);
  const game = gameOf(raw['game']);
  const status = statusOf(raw['status']);
  const createdAt = text(raw['created_at']);
  const role = raw['role'] === 'teacher' || raw['role'] === 'player' ? raw['role'] : null;
  if (!id || !game || !status || !createdAt || !role) return null;
  return { id, game, role, status, createdAt, count: count(raw['count']) ?? 0, winner: text(raw['winner']), place: count(raw['place']) };
};

/** The list from `my_class_games`; entries it can't read are left out; null when the reply isn't a list. */
export const parseClassGames = (raw: unknown): ClassGameEntry[] | null =>
  Array.isArray(raw) ? raw.map(parseEntry).filter((entry): entry is ClassGameEntry => entry !== null) : null;

/** The viewer's own row, as a student. */
export const myPlayer = (game: ClassGame): ClassPlayer | null => game.players.find((player) => player.me) ?? null;

/** How many students have played their turn. */
export const finishedCount = (game: ClassGame): number => game.players.filter((player) => player.turn === 'done').length;

/** Whether the page should read the game again soon: students are still joining or playing. */
export const isLive = (game: ClassGame | null): boolean => game !== null && (game.status === 'lobby' || game.status === 'playing');

/** What the class panel shows: for the teacher, for a student in it, and for a visitor (signed in or not). */
export const classView = (game: ClassGame, signedIn: boolean, now: number): ClassView => {
  if (game.status === 'expired') return 'expired';
  if (game.status === 'done') return 'results';
  if (game.me === 'teacher') return game.status === 'lobby' ? 'teacherLobby' : 'teacherPlaying';
  const mine = myPlayer(game);
  if (!mine) {
    if (game.status === 'lobby') return signedIn ? 'closed' : 'joinAsGuest';
    return 'closed';
  }
  if (game.status === 'lobby') return 'waitingStart';
  if (mine.turn === 'done') return 'waitingOthers';
  if (mine.turn === 'missed') return 'missed';
  if (mine.turn === 'ready' && game.startUntil && now > Date.parse(game.startUntil)) return 'tooLate';
  return 'yourTurn';
};

/**
 * Whether a student's page keeps listening after the game is over: until the teacher plays again, so the student moves
 * into the new game by themselves (Vadym: "with the same people, if they are still on the site").
 */
export const awaitsNext = (game: ClassGame | null): boolean => game !== null && game.status === 'done' && game.me === 'player' && game.next === null;

/** Whether the server's class signal of a player's own topic is a new class game, and which (Play again). */
export const classInviteFrom = (event: string, payload: Record<string, unknown>): ClassInvite | null => {
  if (event !== 'class') return null;
  const game = gameOf(payload['game']);
  const id = classIdFrom(text(payload['id']));
  const from = classIdFrom(text(payload['from']));
  return game && id && from ? { game, id, from } : null;
};

/** The medal beside a place in the table (top three). */
export const placeMedal = (place: number | null): string | null => {
  if (place === 1) return '🥇';
  if (place === 2) return '🥈';
  if (place === 3) return '🥉';
  return null;
};

/** A student's name as the class tables show it: "(guest)" for a guest, "(you)" for the viewer. */
export const playerLabel = (player: ClassPlayer, t: Translate): string => {
  const name = player.name ?? t('classGame.unnamed');
  const shown = player.guest ? t('classGame.guestName', { name }) : name;
  return player.me ? t('classGame.you', { name: shown }) : shown;
};

/** Where a class game of the list opens: its game's page with `?class=<id>`. */
export const classGamePath = (entry: Pick<ClassGameEntry, 'id' | 'game'>): string => `${CLASS_GAME_PATH[entry.game]}?class=${entry.id}`;

/** The day a class game was made, for the list ("26 Dec 2026"). */
export const classGameDate = (at: string, language: string): string =>
  new Date(at).toLocaleDateString(language, { day: 'numeric', month: 'short', year: 'numeric' });

/** A score in the class table: as the game writes it (a time in Memory Match), a dash when there is none. */
export const scoreText = (score: number | null, format?: (score: number) => string): string =>
  score === null ? '–' : format ? format(score) : String(score);
