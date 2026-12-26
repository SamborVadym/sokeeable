import type { Translate } from '../types/i18n';
import type { DuelColumn, DuelPerson, DuelSide, DuelStatus, DuelView } from '../types/duel';
import { dailyLimitOf } from '../../../utils/duelLimit';
import { defaultTranslate } from './i18n';
import { SHARE_URL } from './share';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** The duel id in the part of the address after /word-builder/ ("duel/<id>"); null for anything else. */
export const duelIdFrom = (rest: string | undefined): string | null => {
  const match = /^duel\/([^/]+)\/?$/.exec(rest ?? '');
  const id = match?.[1]?.toLowerCase() ?? null;
  return id && ID.test(id) ? id : null;
};

/** The route of a duel inside the app. */
export const duelPath = (id: string): string => `/word-builder/duel/${id}`;

/** The link a friend opens. */
export const duelUrl = (id: string, base = SHARE_URL): string => `${base}/duel/${id}`;

const parsePerson = (raw: unknown): DuelPerson | null =>
  isRecord(raw) ? { name: text(raw['name']), avatar: text(raw['avatar']), deleted: raw['deleted'] === true, guest: raw['guest'] === true } : null;

const TURNS: readonly DuelSide['turn'][] = ['none', 'ready', 'playing', 'done'];

const parseSide = (raw: unknown): DuelSide | null => {
  if (!isRecord(raw)) return null;
  const turn = TURNS.find((value) => value === raw['turn']);
  if (!turn) return null;
  const words = Array.isArray(raw['words']) ? raw['words'].filter((word): word is string => typeof word === 'string') : [];
  return { turn, score: num(raw['score']), words, longest: num(raw['longest']) };
};

const STATUSES: readonly DuelStatus[] = ['open', 'ready', 'done', 'expired'];
const WINNERS: readonly NonNullable<DuelView['winner']>[] = ['me', 'them', 'creator', 'opponent', 'draw'];

/** The database's `get_duel` reply; null when there is no such duel. */
export const parseDuel = (raw: unknown): DuelView | null => {
  if (!isRecord(raw)) return null;
  const id = text(raw['id']);
  const status = STATUSES.find((value) => value === raw['status']);
  const creator = parsePerson(raw['creator']);
  const deadline = text(raw['deadline']);
  if (!id || !status || !creator || !deadline) return null;
  return {
    id,
    status,
    me: raw['me'] === 'creator' || raw['me'] === 'opponent' ? raw['me'] : null,
    deadline,
    creator,
    opponent: parsePerson(raw['opponent']),
    mine: parseSide(raw['mine']),
    theirs: parseSide(raw['theirs']),
    bigWord: text(raw['big_word']),
    winner: WINNERS.find((value) => value === raw['winner']) ?? null,
    invited: parsePerson(raw['invited']),
    reserved: raw['reserved'] === true,
    dailyLimit: dailyLimitOf(raw),
  };
};

/** The viewer's column and the other player's, side by side, for a duel's result. */
export const duelColumns = (duel: DuelView): [DuelColumn, DuelColumn] => {
  const meCreator = duel.me !== 'opponent';
  return [
    { who: 'me', person: meCreator ? duel.creator : duel.opponent, side: duel.mine, won: duel.winner === 'me' },
    { who: 'them', person: otherPlayer(duel), side: duel.theirs, won: duel.winner === 'them' },
  ];
};

/** How a player is called: their name ("(guest)" after a guest's), "deleted player" once they left, else a guest or a friend. */
export const personName = (person: DuelPerson | null | undefined, t: Translate = defaultTranslate): string => {
  if (person?.deleted) return t('duel.deletedPlayer');
  if (person?.guest) return person.name ? t('duel.guestName', { name: person.name }) : t('duel.guest');
  return person?.name ?? t('duel.friend');
};

/** For someone who isn't one of the players: the winner's (null: a draw or no winner), as `get_duel` names them. */
export const winnerPerson = (duel: DuelView): DuelPerson | null => {
  if (duel.winner === 'creator') return duel.creator;
  if (duel.winner === 'opponent') return duel.opponent;
  return null;
};


/** The other player, as the viewer sees the duel. */
export const otherPlayer = (duel: DuelView): DuelPerson | null => (duel.me === 'opponent' ? duel.creator : duel.opponent);

/** What the lobby shows the viewer. */
export type DuelStage =
  | 'signIn' // signed out: play as a guest or sign in to accept
  | 'taken' // two other players
  | 'reserved' // waiting for another, invited player
  | 'limit' // today's duels for a student are used up, so the viewer didn't join
  | 'expired'
  | 'play' // your turn is waiting
  | 'resume' // your turn is running (after a reload)
  | 'waitingJoin' // you played; nobody has accepted yet
  | 'waitingTurn' // you played; the other player hasn't
  | 'done';

/** `signedIn`: the viewer has a session (an account or a guest one). */
export const duelStage = (duel: DuelView, signedIn: boolean): DuelStage => {
  if (duel.status === 'done') return 'done';
  if (!duel.me) {
    if (duel.status === 'expired') return 'expired';
    if (!signedIn) return 'signIn';
    if (duel.dailyLimit !== null) return 'limit';
    return duel.reserved ? 'reserved' : 'taken';
  }
  if (duel.mine?.turn === 'playing') return 'resume';
  if (duel.status === 'expired') return 'expired';
  if (duel.mine?.turn !== 'done') return 'play';
  return duel.opponent ? 'waitingTurn' : 'waitingJoin';
};

/** The invitation: who sends it, without the word. */
export const duelInvite = (sender: string | null, t: Translate = defaultTranslate): string =>
  sender ? t('duel.inviteText', { name: sender }) : t('duel.inviteTextAnonymous');

/** What the creator reads after playing, while the duel waits: for the invited player, or for anyone who opens the link. */
export const waitingKey = (stage: DuelStage, invited: DuelPerson | null): 'duel.waitingJoin' | 'duel.waitingInvited' | 'duel.waitingTurn' => {
  if (stage !== 'waitingJoin') return 'duel.waitingTurn';
  return invited ? 'duel.waitingInvited' : 'duel.waitingJoin';
};

/**
 * How the creator's ways to bring in an opponent (invite by nickname, share the link) show on an open duel: in full
 * before playing; folded away once played, so the result and Refresh come first; not at all once a player is invited
 * and the creator has played, or for anyone else.
 */
export const inviteTools = (duel: DuelView, stage: DuelStage): 'open' | 'folded' | 'none' => {
  if (duel.me !== 'creator' || duel.status !== 'open') return 'none';
  if (stage !== 'waitingJoin') return 'open';
  return duel.invited ? 'none' : 'folded';
};
