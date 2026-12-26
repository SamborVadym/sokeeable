/** A server-checked round as it starts: the word and its rules, never its answers. */
export type CheckedStart = {
  session: string;
  bigWord: string;
  /** How many words the round has (to show "0 of 24"). */
  possible: number;
  minutes: number;
  minLength: number;
  secondsLeft: number;
  /** Words already accepted (when a reload picks up a running attempt). */
  found: string[];
  /** The Kyiv day and challenge number of a daily attempt. */
  day: string | null;
  number: number | null;
  /** The day's first attempt: the one on the daily board. */
  counted: boolean;
};

/** The database's answer to one typed word. */
export type CheckedReply = 'ok' | 'duplicate' | 'short' | 'not_word' | 'too_fast' | 'time_up' | 'failed';

/** A finished checked round: what was found and, now, every answer. */
export type CheckedResult = {
  session: string;
  found: string[];
  answers: string[];
  translations: Record<string, string>;
  day: string | null;
  number: number | null;
  counted: boolean;
};

/** A finished daily challenge attempt, as the results screen shows it. */
export type ChallengeOutcome = {
  number: number | null;
  /** The day's first attempt: on the board. */
  counted: boolean;
  day: string | null;
};

/** Where a counted attempt landed on the day's board. */
export type ChallengePlace = { place: number; total: number };

/** How a game plays checked rounds (when signed in with Supabase). */
export type CheckedSource = {
  startDaily: () => Promise<CheckedStart | null>;
  /** Starts (or resumes) the player's turn of a duel. */
  startDuel: (duel: string) => Promise<CheckedStart | null>;
  /** The player's one turn in a class game, on the class's big word. */
  startClass: (classId: string) => Promise<CheckedStart | null>;
  submit: (session: string, word: string) => Promise<CheckedReply>;
  finish: (session: string) => Promise<CheckedResult | null>;
};
