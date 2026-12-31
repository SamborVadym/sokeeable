/** A tile shows one letter, or "qu" (the grid's only q, as two letters). */
export type Tile = string;

/** A path through the grid: tile indexes (0-15, row by row), in the order the word is spelled, none twice. */
export type Path = readonly number[];

/** A round as the server (or the browser) starts it, or picks it up again in a duel. */
export type DiceRound = { run: string; tiles: Tile[]; secondsLeft: number; found: string[]; score: number };

/** Why a word didn't count. `unchecked`: not on our list, and the online dictionary couldn't be asked (slow or down). */
export type Rejection = 'path' | 'short' | 'long' | 'found' | 'unknown' | 'unchecked' | 'fast' | 'time';

/** The answer to a word: counted with its points and the new totals, or why not. */
export type WordReply = { ok: true; word: string; points: number; score: number } | { ok: false; word: string; reason: Rejection };

/** A word found, with its Ukrainian translation when the dictionary has one. */
export type FoundWord = { word: string; uk: string | null };

/** The end of a round: the score, the words found (in order), whether it counts, and the best score before it. */
export type Finish = { score: number; words: FoundWord[]; counted: boolean; best: number | null };

/** The last thing that happened to a word, for the line under the grid. */
export type Feedback = { id: number; word: string } & ({ ok: true; points: number } | { ok: false; reason: Rejection });

/** A dice duel as the server shows it to the viewer (`get_dice_duel`). */
type DuelStatus = 'open' | 'ready' | 'done' | 'expired';
type DuelRole = 'creator' | 'opponent';
/** `guest`: played without an account ("Name (guest)"). */
export type DuelPlayer = { name: string | null; avatar: string | null; deleted: boolean; guest: boolean };
export type DuelSide = { turn: 'none' | 'ready' | 'playing' | 'done'; score: number | null; words: number | null };
type DuelWinner = 'me' | 'them' | 'creator' | 'opponent' | 'draw';
export type DiceDuel = {
  id: string;
  status: DuelStatus;
  me: DuelRole | null;
  creator: DuelPlayer | null;
  opponent: DuelPlayer | null;
  mine: DuelSide | null;
  theirs: DuelSide | null;
  /** For a visitor once both have played: the creator's side, then the opponent's. */
  sides: readonly [DuelSide, DuelSide] | null;
  winner: DuelWinner | null;
  /** The viewer didn't join: today's duels for a student are used up (this many a day). */
  dailyLimit: number | null;
};
