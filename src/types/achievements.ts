import type { GameId } from './game';

/** The counts `my_achievements` works out on the server from the player's own rows. */
export type AchievementProgress = {
  results: number;
  games: number;
  streak: number;
  early: number;
  night: number;
  photo: number;
  duelWins: number;
  words: number;
  longWord: number;
  /** Days the Word Builder daily word was played (each day once). */
  daily: number;
  typingTests: number;
  trapsRuns: number;
  grammarRuns: number;
  typingWpm: number;
  typingPerfect: number;
  trapsBest: number;
  grammarBest: number;
  sentences: number;
  memoryBoards: number;
  memoryClean: number;
  /** The fastest Memory Match board at a person's pace, or null before the first one. */
  memoryFastestMs: number | null;
  pictureRounds: number;
  picturePerfect: number;
  diceRounds: number;
  diceBest: number;
  diceLong: number;
  swipeRounds: number;
  swipeBest: number;
  swipeClean: number;
  guessSolved: number;
  guessSharp: number;
  /** The longest streak of days with the Guess the Word word of the day found. */
  guessStreak: number;
  /** Listen & Type rounds played to the end at a person's pace. */
  listenRounds: number;
  /** Listen & Type rounds with all ten right without a clue. */
  listenPerfect: number;
  /** Listen & Type sentences typed right without a clue. */
  listenSentences: number;
  /** Phrasal Verbs rounds played to the end at a person's pace, with a right answer. */
  phrasalRounds: number;
  /** Phrasal Verbs rounds with all ten right. */
  phrasalPerfect: number;
  /** Phrasal Verbs right answers in counted rounds. */
  phrasalRight: number;
  /** My mistakes put right in rounds played to the end at a person's pace. */
  mistakesFixed: number;
  /** Irregular Verbs rounds played to the end at a person's pace, with a verb right. */
  irregularRounds: number;
  /** Irregular Verbs rounds with all ten verbs right. */
  irregularPerfect: number;
  /** Irregular Verbs verbs with both forms right. */
  irregularVerbs: number;
  /** Word Groups puzzles solved (every group found) at a person's pace. */
  groupsRounds: number;
  /** Word Groups puzzles solved without a mistake. */
  groupsPerfect: number;
  /** Word Groups groups found in counted rounds. */
  groupsFound: number;
  /** Tense Detective rounds played to the end at a person's pace. */
  tenseRounds: number;
  /** Tense Detective rounds with all ten situations solved. */
  tensePerfect: number;
  /** Tense Detective situations solved (meaning and sentence right) in counted rounds. */
  tenseSolved: number;
  /** Verb Shuffle rounds played to the end at a person's pace. */
  verbRounds: number;
  /** Verb Shuffle rounds with every sentence right. */
  verbPerfect: number;
  /** Verb Shuffle sentences right in counted rounds. */
  verbRight: number;
};

type AchievementMetric = keyof AchievementProgress;

export type AchievementId =
  | 'streak'
  | 'regular'
  | 'explorer'
  | 'duelist'
  | 'earlyBird'
  | 'nightOwl'
  | 'photogenic'
  | 'wordHunter'
  | 'longWord'
  | 'dailyWord'
  | 'speed'
  | 'typingTests'
  | 'flawless'
  | 'trapRuns'
  | 'grammarRuns'
  | 'trapStreak'
  | 'grammarStreak'
  | 'firstTry'
  | 'memoryBoards'
  | 'memoryClean'
  | 'memoryFast'
  | 'pictureRounds'
  | 'pictureStars'
  | 'diceRounds'
  | 'diceScore'
  | 'diceLong'
  | 'swipeRounds'
  | 'swipeScore'
  | 'swipeClean'
  | 'guessSolved'
  | 'guessSharp'
  | 'guessStreak'
  | 'listenRounds'
  | 'listenPerfect'
  | 'listenSentences'
  | 'phrasalRounds'
  | 'phrasalPerfect'
  | 'phrasalRight'
  | 'mistakesFixed'
  | 'irregularRounds'
  | 'irregularPerfect'
  | 'irregularVerbs'
  | 'groupsRounds'
  | 'groupsPerfect'
  | 'groupsFound'
  | 'tenseRounds'
  | 'tensePerfect'
  | 'tenseSolved'
  | 'verbRounds'
  | 'verbPerfect'
  | 'verbRight';

/** The platform's own badges, or the game a badge belongs to (its id in `src/data/games.ts`). */
export type AchievementGroup = 'platform' | GameId;

/**
 * A badge: the count it watches and the goal of each level, easiest first. `lower`: a smaller count is better (a time),
 * so a level is reached under its goal.
 */
export type Achievement = {
  id: AchievementId;
  group: AchievementGroup;
  emoji: string;
  metric: AchievementMetric;
  levels: readonly number[];
  lower?: boolean;
};

/** A badge as the player has it: the levels reached, and the goal and count of the next one (null once all are reached). */
export type AchievementState = {
  achievement: Achievement;
  level: number;
  next: number | null;
  value: number | null;
};

/** An avatar frame: unlocked by the total of badge levels (`levels`); `none` is always there. */
export type AvatarFrameId = 'none' | 'amber' | 'emerald' | 'sky' | 'rose' | 'galaxy' | 'gold';

export type AvatarFrame = { id: AvatarFrameId; levels: number; className: string };
