import type { DuelDeleteKind, DuelFilter, DuelGame, DuelGameFilter, DuelItemState, DuelRecord, DuelRecordItem } from '../types/duelRecord';

/** Duels on the "Your duels" card, and on a page of "All duels". */
export const CARD_DUELS = 5;
export const DUELS_PER_PAGE = 20;

/** The query for duels another player is waiting on (invitations and your turn); the database caps a page at 50. */
export const INCOMING_QUERY = { filter: 'waiting', limit: 50, offset: 0 } as const;
/** How many of them the home page lists before "All duels". */
export const INCOMING_SHOWN = 3;

export const DUEL_FILTERS: readonly DuelFilter[] = ['all', 'waiting', 'finished'];

/** The games with duels, in the order of their cards. */
export const DUEL_GAMES: readonly DuelGame[] = ['word-builder', 'memory-match', 'word-dice', 'swipe-cards'];
/** The game chips of "All duels": every game, then each game with duels. */
export const DUEL_GAME_FILTERS: readonly DuelGameFilter[] = ['all', ...DUEL_GAMES];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

const STATUSES: readonly DuelRecordItem['status'][] = ['open', 'ready', 'done', 'expired', 'invited'];
const OUTCOMES: readonly NonNullable<DuelRecordItem['outcome']>[] = ['won', 'lost', 'draw'];
const ROLES: readonly NonNullable<DuelRecordItem['role']>[] = ['creator', 'opponent'];
const TURNS: readonly NonNullable<DuelRecordItem['myTurn']>[] = ['ready', 'playing', 'done'];

const parseItem = (raw: unknown): DuelRecordItem | null => {
  if (!isRecord(raw)) return null;
  const id = text(raw['id']);
  const at = text(raw['at']);
  const status = STATUSES.find((value) => value === raw['status']);
  if (!id || !at || !status) return null;
  const opponent = raw['opponent'];
  const invited = raw['invited'];
  return {
    id,
    // Lists from before memory duels have no game: those are all Word Builder's.
    game: DUEL_GAMES.find((game) => game === raw['game']) ?? 'word-builder',
    at,
    opponent: isRecord(opponent) ? { name: text(opponent['name']), avatar: text(opponent['avatar']), deleted: opponent['deleted'] === true } : null,
    status,
    invited: isRecord(invited) ? { name: text(invited['name']), avatar: text(invited['avatar']), deleted: invited['deleted'] === true } : null,
    outcome: OUTCOMES.find((value) => value === raw['outcome']) ?? null,
    myTurn: TURNS.find((value) => value === raw['my_turn']) ?? null,
    mine: count(raw['mine']),
    theirs: count(raw['theirs']),
    role: ROLES.find((value) => value === raw['role']) ?? null,
    joinedAt: text(raw['joined_at']),
  };
};

/** `my_duels()`'s answer; null when it isn't one. Unreadable duels are left out. */
export const parseDuelRecord = (raw: unknown): DuelRecord | null => {
  if (!isRecord(raw)) return null;
  const won = count(raw['won']);
  const lost = count(raw['lost']);
  const drawn = count(raw['drawn']);
  const yourMove = count(raw['your_move']);
  const total = count(raw['total']);
  if (won === null || lost === null || drawn === null || yourMove === null || total === null || !Array.isArray(raw['items'])) return null;
  const items = raw['items'].map(parseItem).filter((item): item is DuelRecordItem => item !== null);
  return { won, lost, drawn, yourMove, total, items };
};

/** How many pages a list of `total` duels takes (at least 1). */
export const pageCount = (total: number, perPage: number = DUELS_PER_PAGE): number => Math.max(1, Math.ceil(total / perPage));

/**
 * A duel's result, or what happens next: play first (your own new duel), your turn (the other player is waiting),
 * send the link, or wait for the other player. `inProgress` when the database doesn't say whose turn it is.
 */
export const duelItemState = (item: DuelRecordItem): DuelItemState => {
  if (item.outcome) return item.outcome;
  if (item.status === 'invited') return 'invited';
  if (item.status !== 'open' && item.status !== 'ready') return 'expired';
  if (item.myTurn === null) return 'inProgress';
  if (item.myTurn !== 'done') return item.status === 'open' ? 'playFirst' : 'yourTurn';
  if (item.status === 'open') return item.invited ? 'waitingInvited' : 'waitingJoin';
  return 'waitingTurn';
};

/**
 * Each duel game's emoji, as on its card in `src/data/games.ts` (not imported from there: the registry loads the games,
 * and Word Builder shows the duel list, which would make a cycle).
 */
export const DUEL_GAME_EMOJI: Readonly<Record<DuelGame, string>> = { 'word-builder': '🧩', 'memory-match': '🃏', 'word-dice': '🎲', 'swipe-cards': '👆' };

/** Where a duel of the record opens: its game's duel page. */
export const duelRecordPath = (item: Pick<DuelRecordItem, 'id' | 'game'>): string =>
  item.game === 'word-builder' ? `/word-builder/duel/${item.id}` : `/${item.game}?duel=${item.id}`;

/** Where "Start a new duel" sends the player for a game: its start screen, which makes a duel at once (`?play=duel`). */
export const newDuelPath = (game: DuelGame): string => `/${game}?play=duel`;

/** How a decided duel's two scores are written: words and points as they are, times as seconds with one decimal ("—" unfinished). */
export const duelScores = (item: Pick<DuelRecordItem, 'game' | 'mine' | 'theirs'>, language: string): { mine: string; theirs: string } => {
  if (item.game !== 'memory-match') return { mine: String(item.mine ?? 0), theirs: String(item.theirs ?? 0) };
  const seconds = (ms: number | null) =>
    ms === null ? '—' : (Math.floor(ms / 100) / 10).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return { mine: seconds(item.mine), theirs: seconds(item.theirs) };
};

/** The text key of a decided duel's result: words for Word Builder ("Won 12:9"), times for Memory Match. */
export const duelResultKey = (state: 'won' | 'lost' | 'draw', game: DuelGame): `duels.${'won' | 'lost' | 'draw'}${'Score' | 'Time'}` =>
  `duels.${state}${game === 'memory-match' ? 'Time' : 'Score'}`;

/** Who a duel in the list is against: the opponent, else the player the viewer invited (null: nobody yet). */
export const duelListPerson = (item: DuelRecordItem): DuelRecordItem['opponent'] => item.opponent ?? item.invited;

/** The line naming the other side of a duel in the list. */
export const duelAgainstKey = (item: DuelRecordItem): 'duels.against' | 'duels.invitedAgainst' | 'duels.noOpponent' => {
  if (item.opponent) return 'duels.against';
  return item.invited ? 'duels.invitedAgainst' : 'duels.noOpponent';
};

/** Duels another player waits on: invitations to accept, and duels where it's the viewer's turn. */
export const incomingDuels = (items: readonly DuelRecordItem[]): DuelRecordItem[] =>
  items.filter((item) => {
    const state = duelItemState(item);
    return state === 'invited' || state === 'yourTurn';
  });

/** What deleting a duel would do: null for a duel that isn't waiting any more (decided or expired), which stays. */
export const duelDeleteKind = (status: DuelRecordItem['status'], decided: boolean, mine: boolean): DuelDeleteKind | null => {
  if (decided || !mine) return null;
  if (status === 'invited') return 'invited';
  if (status === 'open') return 'mine';
  return status === 'ready' ? 'joined' : null;
};

/** What deleting a duel of the list would do (null: it can't be deleted). */
export const listDuelDeleteKind = (item: DuelRecordItem): DuelDeleteKind | null => duelDeleteKind(item.status, item.outcome !== null, true);
