import type { TurnAway } from './turnAway';

/** The games a teacher can play with a class. */
export type ClassGameName = 'word-dice' | 'swipe-cards' | 'word-builder' | 'memory-match';

/** What a game's class board is made with, when the teacher picks it (Memory Match: board size and card language). */
export type ClassSettings = { level: string; lang: string };

/** `lobby`: students are joining; `playing`: the teacher pressed Start; `expired`: never started within a day. */
export type ClassStatus = 'lobby' | 'playing' | 'done' | 'expired';

/** One student's turn; `missed`: never begun, and the game is over. */
export type ClassTurn = 'ready' | 'playing' | 'done' | 'missed';

export type ClassPlayer = {
  name: string | null;
  avatar: string | null;
  guest: boolean;
  /** The viewer. */
  me: boolean;
  turn: ClassTurn;
  /** The teacher sees them at any time, everyone else once the game is over. Word Dice: points and words. */
  score: number | null;
  detail: number | null;
  /** Once the game is over, for those who played. */
  place: number | null;
  /** How often and how long they left the game during their turn; only the teacher sees it. */
  away: TurnAway | null;
};

/** A class game as the server shows it to the viewer (never the board). */
export type ClassGame = {
  id: string;
  game: ClassGameName;
  status: ClassStatus;
  me: 'teacher' | 'player' | null;
  teacher: { name: string | null; avatar: string | null } | null;
  createdAt: string;
  startedAt: string | null;
  /** The last moment a student may begin, once started. */
  startUntil: string | null;
  max: number;
  count: number;
  players: ClassPlayer[];
  /** The game the teacher started after this one (Play again), for its teacher and students. */
  next: string | null;
};

/** One class game in the viewer's list. */
export type ClassGameEntry = {
  id: string;
  game: ClassGameName;
  role: 'teacher' | 'player';
  status: ClassStatus;
  createdAt: string;
  count: number;
  winner: string | null;
  /** The viewer's place as a student, once over. */
  place: number | null;
};

/** What the class panel shows the viewer. */
export type ClassView =
  | 'teacherLobby'
  | 'teacherPlaying'
  | 'joinAsGuest'
  | 'waitingStart'
  | 'yourTurn'
  | 'waitingOthers'
  | 'missed'
  | 'tooLate'
  | 'closed'
  | 'results'
  | 'expired';

/** A game's names for its two numbers in the class table, and how its score reads (Memory Match: a time). */
export type ClassColumns = { score: string; detail: string; formatScore?: (score: number) => string };
