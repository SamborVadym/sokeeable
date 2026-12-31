/** The games whose board adds up the game's points over the period (the same points as the weekly league). */
export type PointsBoard = 'guess-the-word' | 'listen-and-type' | 'phrasal-verbs' | 'irregular-verbs' | 'word-groups' | 'tense-detective' | 'verb-shuffle';

/** The games that have leaderboards (the ids the database's `leaderboard` function takes). */
export type BoardGame = 'word-builder' | 'typing-test' | 'english-traps' | 'grammar-quiz' | 'sentence-builder' | 'memory-match' | 'word-dice' | 'swipe-cards'
  | PointsBoard;

/** Today (since 00:00 UTC), the last 7 days, or all time. */
export type BoardPeriod = 'today' | 'week' | 'all';

/** One board: Word Builder by round minutes (a) and shortest word (b); Typing Test by seconds (a). */
export type BoardQuery = { game: BoardGame; period: BoardPeriod; a: number; b: number };

/** A row of the board: only public fields. `name` is null when the player shows no name. */
export type BoardEntry = { place: number; name: string | null; avatar: string | null; score: number; me: boolean };

/** Where the signed-in player is: `above` is the next player's score; `change` the places gained in 7 days (all time only). */
export type BoardMe = { place: number; score: number; above: number | null; change: number | null };

export type Board = { total: number; top: BoardEntry[]; me: BoardMe | null };

export type BoardStatus = 'loading' | 'ready' | 'failed';
