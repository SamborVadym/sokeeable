/** A letter's mark after a try: in the right place, in the word but somewhere else, or not in the word. */
export type Mark = 'right' | 'near' | 'absent';

/** One try with a mark for each of its 5 letters. */
export type Guess = { word: string; marks: readonly Mark[] };

/** A round as the server (or the browser) starts it, or picks it up again: the word of the day has its day and number. */
export type GuessRound = { run: string; daily: string | null; number: number | null; guesses: Guess[]; over: boolean; solved: boolean };

/** Why a try wasn't taken (it doesn't use one of the six). `short`: fewer than 5 letters (only the browser says it). */
export type Rejection = 'short' | 'length' | 'unknown' | 'unchecked' | 'repeat' | 'over';

/** The answer to a try: its marks and where the round is, or why it wasn't taken. */
export type GuessReply = { ok: true; word: string; marks: Mark[]; tries: number; over: boolean; solved: boolean } | { ok: false; word: string; reason: Rejection };

/**
 * The end of a round: the hidden word with its meaning and Ukrainian translation, the tries, whether it was found,
 * whether it was left with End game, whether it counts (league points, badges, stats) and its league points.
 */
export type GuessFinish = {
  word: string;
  meaning: string;
  uk: string;
  solved: boolean;
  guesses: Guess[];
  daily: string | null;
  number: number | null;
  ended: boolean;
  counted: boolean;
  points: number;
};

/** A hidden word in the bundled list (the database has the same, `guess_words`). */
export type HiddenWord = { word: string; meaning: string; uk: string };

/** The bundled words, only for playing without the database. */
export type WordBank = { answers: readonly HiddenWord[]; allowed: ReadonlySet<string> };

/** The signed-in player's numbers (`my_guess_stats`): counted rounds, words found, the tries each took, and the streak of words of the day. */
export type GuessStats = { played: number; solved: number; tries: readonly number[]; streak: number; bestStreak: number };

/** The last rejected try, for the line under the grid. */
export type Feedback = { id: number; reason: Rejection };
