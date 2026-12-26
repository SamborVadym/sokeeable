/** The bank's three tiers: 1 beginner and elementary, 2 pre-intermediate and intermediate, 3 the levels above. */
export type Tier = 1 | 2 | 3;

/** How big a puzzle is: 3 groups of 3 words (Easy) or 4 groups of 4 (Hard). */
export type GroupSize = 3 | 4;

/** A group: what links its words, in English and Ukrainian, and its words (four in the bank; one the player found or was shown at the end). */
export type FoundGroup = { title: string; uk: string; words: readonly string[] };

/**
 * A puzzle of the bank, as `scripts/word-groups/puzzles.txt` writes it (the bundled copy, `data/puzzles.json`): four
 * groups, easiest first. The easy puzzle is the first three groups with their first three words.
 */
export type BankPuzzle = { id: string; tier: Tier; groups: readonly FoundGroup[] };

/** The start of a round: the run (`local` without the server), its size, the words in a mixed order and the tries. */
export type GroupsStart = { run: string; size: GroupSize; words: readonly string[]; tries: number };

/** The reply to a guess. */
export type GuessReply = {
  /** right: a group found; near: one word away from a group; wrong: further off; repeat: tried before (costs nothing). */
  verdict: 'right' | 'near' | 'wrong' | 'repeat';
  /** The group found, for a right guess. */
  group: FoundGroup | null;
  /** Mistakes the player may still make. */
  tries: number;
  over: boolean;
  /** At the end: the groups not found, so the player sees the whole answer. */
  rest: readonly FoundGroup[];
  /** At the end: whether the round counts (league points, badges), and its points. */
  counted: boolean;
  points: number;
};

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed';

export type RoundState = {
  phase: Phase;
  size: GroupSize;
  /** The words still on the board, in the order shown. */
  words: readonly string[];
  selected: readonly string[];
  found: readonly FoundGroup[];
  /** The groups the player didn't find, shown once the round is over. */
  missed: readonly FoundGroup[];
  tries: number;
  mistakes: number;
  checking: boolean;
  /** What the last guess was, for the line under the board. */
  last: GuessReply['verdict'] | null;
  /** The round is over (all groups found or no tries left); the board shows the answer until the player goes on. */
  over: boolean;
  counted: boolean;
  points: number;
  /** The player left with End game: the end screen shows what they found, and it doesn't count. */
  ended: boolean;
  /**
   * What the picked tiles do for a moment. A found group: they hop one after another, gather in the top row and merge
   * into the group's bar. A mistake: they shake.
   */
  motion: 'hop' | 'gather' | 'merge' | 'shake' | null;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'loaded'; start: GroupsStart }
  | { type: 'toggle'; word: string }
  | { type: 'clear' }
  | { type: 'shuffle'; random: () => number }
  | { type: 'checking' }
  | { type: 'motion'; motion: RoundState['motion'] }
  | { type: 'gather' }
  | { type: 'replied'; reply: GuessReply }
  | { type: 'failed' }
  | { type: 'finish' }
  | { type: 'ended' };
