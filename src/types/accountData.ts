import type { Language } from './i18n';
import type { LeagueWeek } from './league';
import type { EnglishLevel } from './learner';
import type { TypingTestRecord, WordBuilderRound } from './results';
import type { Role } from './role';
import type { PersonalRecords } from './stats';

/** Everything the account holds, as the person downloads it. */
export type DataExport = {
  exportedAt: string;
  email: string;
  profile: Record<string, unknown> | null;
  wordBuilderRounds: unknown[];
  typingTests: unknown[];
  savedWords: unknown[];
  /** Daily challenge attempts: the words typed in each and when. */
  challengeSessions: unknown[];
  /** Every word found in Word Builder: when first, and how often. */
  collectedWords: unknown[];
  /** Duels the person made or joined (their turns are in challengeSessions). */
  duels: unknown[];
  /** Which league group the person was in each week. */
  leagueWeeks: unknown[];
  /** How each finished week ended: tier, place, points, moved up or down. */
  leagueResults: unknown[];
  /** English Traps visits: traps answered, right, and the longest streak. */
  trapsRuns: unknown[];
  /** English Grammar Quiz visits: questions answered, right, and the longest streak. */
  grammarRuns: unknown[];
  /** Sentence Builder visits: sentences finished, solved, right on the first try, and the longest streak. */
  sentenceRuns: unknown[];
  /** Every Sentence Builder sentence finished: which one, solved, right on the first try, and the time. */
  sentenceAnswers: unknown[];
  /** Memory Match boards: flips, wrong pairs, the time and whether it counted (never the board's layout). */
  memoryRuns: unknown[];
  /** Memory Match duels the person played (the boards and results stay in the duel's page). */
  memoryDuels: unknown[];
  /** Picture Match rounds: when, how many pictures named, the stars (first tries) and whether it counted (never the pictures). */
  pictureRuns: unknown[];
  /** Word Dice rounds: the board, the words found, the score, when, and whether it was left early. */
  diceRuns: unknown[];
  /** Word Dice duels the person played (the scores stay on the duel's page). */
  diceDuels: unknown[];
  /** Swipe Cards rounds: the answers given, how many were right and wrong, when, whether it was left early and whether it counted. */
  swipeRuns: unknown[];
  /** Swipe Cards duels the person played (the scores stay on the duel's page). */
  swipeDuels: unknown[];
  /** Guess the Word rounds: the day of a word of the day, the tries, when, whether the word was found, left early or counted. */
  guessRuns: unknown[];
  /** Listen & Type rounds: words or sentences, the level's tier, how each answer went, when, left early or counted. */
  listenRuns: unknown[];
  /** Phrasal Verbs rounds: the level's tier, how each answer went, when, left early or counted. */
  phrasalRuns: unknown[];
  /** Irregular Verbs rounds: the level's tier, the translation language, how each verb went, when, left early or counted. */
  irregularRuns: unknown[];
  groupRuns: unknown[];
  tenseRuns: unknown[];
  verbRuns: unknown[];
  /** My mistakes still to put right: which game and question, how often missed and when. */
  mistakes: unknown[];
  /** My mistakes rounds: the questions dealt, how each answer went, when, left early or counted. */
  mistakeRuns: unknown[];
  /** Class games made as a teacher: which game, when made and started (never the board). */
  classGames: unknown[];
  /** Turns in class games as a student: which class game, when joined and played, the score. */
  classTurns: unknown[];
  /** Times the person left the game during their duel and class turns. */
  timeAway: unknown[];
  /** Bug reports sent while signed in: the text, the email for a reply, the page and browser (the screenshots stay private). */
  bugReports: unknown[];
  /** Devices with push notifications on: the push service's address, the time zone and when (never the keys). */
  pushDevices: unknown[];
};

/** English Traps or Grammar Quiz runs, added up. */
export type RunTotals = { answered: number; correct: number; best: number };

/** Sentence Builder runs, added up. */
export type SentenceTotals = { solved: number; firstTry: number; best: number };

/** Memory Match boards cleared, and the fastest one that counted (ms; null when none did). */
export type MemoryTotals = { boards: number; fastestMs: number | null };

/** Picture Match: rounds finished, and those with all ten pictures named on the first try. */
export type PictureTotals = { rounds: number; perfect: number };

/** Word Dice: rounds played, the best score of a solo round played to the end and the words found in all. */
export type DiceTotals = { rounds: number; best: number; words: number };

/** Swipe Cards: rounds played, the most right answers in a solo round played to the end, and right answers in all. */
export type SwipeTotals = { rounds: number; best: number; correct: number };

/** Guess the Word: rounds finished, words found, and words of the day found. */
export type GuessTotals = { rounds: number; solved: number; daily: number };

/** Listen & Type: rounds finished, and items typed right (with or without a clue). */
export type ListenTotals = { rounds: number; right: number };

/** Phrasal Verbs: rounds finished, and gaps filled right. */
export type PhrasalTotals = { rounds: number; right: number };

/** Irregular Verbs: rounds finished, and verbs with both forms right. */
export type IrregularTotals = { rounds: number; right: number };

/** Word Groups: rounds played to the end, puzzles solved and groups found. */
export type GroupTotals = { rounds: number; solved: number; found: number };

/** Tense Detective: rounds played to the end, and the situations solved in them. */
export type TenseTotals = { rounds: number; solved: number };

/** Verb Shuffle: rounds played to the end, and the sentences right in them. */
export type VerbTotals = { rounds: number; right: number };

/** My mistakes: rounds played to the end, mistakes put right in them, and mistakes still to put right. */
export type MistakeTotals = { rounds: number; fixed: number; left: number };

/** The profile as the report shows it; null = not set. */
export type ReportProfile = {
  email: string;
  firstName: string | null;
  lastName: string | null;
  nickname: string | null;
  role: Role | null;
  level: EnglishLevel | null;
  language: Language | null;
  memberSince: string | null;
  showOnLeaderboards: boolean;
};

/** The readable summary of a `DataExport` that "Download report (PDF)" prints. */
export type DataReport = {
  exportedAt: string;
  profile: ReportProfile;
  records: PersonalRecords;
  /** Average accuracy of all typing tests, rounded; null without tests. */
  accuracy: number | null;
  dailyAttempts: number;
  collectedWords: number;
  duels: number;
  traps: RunTotals;
  grammar: RunTotals;
  sentences: SentenceTotals;
  memory: MemoryTotals;
  pictures: PictureTotals;
  dice: DiceTotals;
  swipe: SwipeTotals;
  guess: GuessTotals;
  listen: ListenTotals;
  phrasal: PhrasalTotals;
  irregular: IrregularTotals;
  groups: GroupTotals;
  tense: TenseTotals;
  verbs: VerbTotals;
  /** My mistakes: rounds played to the end, mistakes put right, and mistakes still to put right. */
  mistakes: MistakeTotals;
  /** The latest tests and rounds, newest first. */
  recentTests: TypingTestRecord[];
  recentRounds: WordBuilderRound[];
  /** Finished league weeks, newest first. */
  leagueWeeks: LeagueWeek[];
  /** Saved words, A to Z. */
  savedWords: string[];
};

/** What the last action in the "Your data" section came to. */
export type DataNotice = 'exported' | 'exportFailed' | 'reportFailed' | 'resultsDeleted' | 'deleteFailed' | 'saveFailed' | null;

/** Which deletion is waiting for a second click. */
export type DataConfirm = 'results' | 'account' | null;
