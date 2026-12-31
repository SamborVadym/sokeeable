import { ACHIEVEMENTS, AVATAR_FRAMES } from '../data/achievements';
import type { Achievement, AchievementId, AchievementProgress, AchievementState, AvatarFrame, AvatarFrameId } from '../types/achievements';
import type { Language, MessageKey, MessageParams } from '../types/i18n';
import { storageKey } from './storageKeys';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const count = (value: unknown): number | null => (typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null);

/** The server's names for the counts (`my_achievements`), by the app's. */
const FIELDS: Readonly<Record<Exclude<keyof AchievementProgress, 'memoryFastestMs'>, string>> = {
  results: 'results',
  games: 'games',
  streak: 'streak',
  early: 'early',
  night: 'night',
  photo: 'photo',
  duelWins: 'duel_wins',
  words: 'words',
  longWord: 'long_word',
  daily: 'daily',
  typingTests: 'typing_tests',
  trapsRuns: 'traps_runs',
  grammarRuns: 'grammar_runs',
  typingWpm: 'typing_wpm',
  typingPerfect: 'typing_perfect',
  trapsBest: 'traps_best',
  grammarBest: 'grammar_best',
  sentences: 'sentences',
  memoryBoards: 'memory_boards',
  memoryClean: 'memory_clean',
  pictureRounds: 'picture_rounds',
  picturePerfect: 'picture_perfect',
  diceRounds: 'dice_rounds',
  diceBest: 'dice_best',
  diceLong: 'dice_long',
  swipeRounds: 'swipe_rounds',
  swipeBest: 'swipe_best',
  swipeClean: 'swipe_clean',
  guessSolved: 'guess_solved',
  guessSharp: 'guess_sharp',
  guessStreak: 'guess_streak',
  listenRounds: 'listen_rounds',
  listenPerfect: 'listen_perfect',
  listenSentences: 'listen_sentences',
  phrasalRounds: 'phrasal_rounds',
  phrasalPerfect: 'phrasal_perfect',
  phrasalRight: 'phrasal_right',
  mistakesFixed: 'mistakes_fixed',
  irregularRounds: 'irregular_rounds',
  irregularPerfect: 'irregular_perfect',
  irregularVerbs: 'irregular_verbs',
  groupsRounds: 'groups_rounds',
  groupsPerfect: 'groups_perfect',
  groupsFound: 'groups_found',
  tenseRounds: 'tense_rounds',
  tensePerfect: 'tense_perfect',
  tenseSolved: 'tense_solved',
  verbRounds: 'verb_rounds',
  verbPerfect: 'verb_perfect',
  verbRight: 'verb_right',
};

/** The counts from `my_achievements`, or null when anything is missing or not a whole count. */
export const parseAchievements = (raw: unknown): AchievementProgress | null => {
  if (!isRecord(raw)) return null;
  const fastest = raw['memory_fastest_ms'] === null ? null : count(raw['memory_fastest_ms']);
  if (fastest === null && raw['memory_fastest_ms'] !== null) return null;
  const counts: Partial<AchievementProgress> = { memoryFastestMs: fastest };
  for (const [key, field] of Object.entries(FIELDS) as [keyof typeof FIELDS, string][]) {
    const value = count(raw[field]);
    if (value === null) return null;
    counts[key] = value;
  }
  return counts as AchievementProgress;
};

const reached = (achievement: Achievement, value: number | null, goal: number): boolean =>
  value !== null && (achievement.lower ? value < goal : value >= goal);

/** How far the player is with one badge: levels reached, and the next goal (null once every level is reached). */
export const achievementState = (achievement: Achievement, progress: AchievementProgress | null): AchievementState => {
  const value = progress === null ? null : progress[achievement.metric];
  const level = achievement.levels.filter((goal) => reached(achievement, value, goal)).length;
  return { achievement, level, next: achievement.levels[level] ?? null, value };
};

/** Every badge with the player's progress, in the catalog's order. */
export const achievementStates = (progress: AchievementProgress | null): AchievementState[] =>
  ACHIEVEMENTS.map((achievement) => achievementState(achievement, progress));

/** Badge levels earned in total: what unlocks the avatar frames. */
export const levelsEarned = (states: readonly AchievementState[]): number => states.reduce((sum, { level }) => sum + level, 0);

/**
 * How full the bar towards the next level is, from 0 to 1 (1 once every level is reached). For a time (`lower`) it is
 * all or nothing, since there is no count to fill up.
 */
export const levelShare = ({ achievement, level, next, value }: AchievementState): number => {
  if (next === null) return 1;
  if (value === null || achievement.lower) return 0;
  const from = level === 0 ? 0 : (achievement.levels[level - 1] ?? 0);
  return Math.min(1, Math.max(0, (value - from) / (next - from)));
};

export const isAvatarFrameId = (value: unknown): value is AvatarFrameId => AVATAR_FRAMES.some(({ id }) => id === value);

/** The frames the player has: `none` always, the rest by the badge levels earned. */
export const unlockedFrames = (levels: number): AvatarFrameId[] =>
  AVATAR_FRAMES.filter((frame) => frame.id === 'none' || levels >= frame.levels).map(({ id }) => id);

/** The frame to show: the picked one while it is unlocked, else none (results deleted, signed out, not read yet). */
export const frameToShow = (picked: AvatarFrameId, unlocked: readonly AvatarFrameId[]): AvatarFrame =>
  AVATAR_FRAMES.find(({ id }) => id === picked && unlocked.includes(id)) ?? (AVATAR_FRAMES[0] as AvatarFrame);

/** The frame picked in this tab (sessionStorage only; the account keeps it under `avatarFrame`); none when there is none. */
export const loadFrame = (storage: Storage = sessionStorage): AvatarFrameId => {
  try {
    const saved = storage.getItem(storageKey('avatar-frame', storage));
    return isAvatarFrameId(saved) ? saved : 'none';
  } catch {
    return 'none';
  }
};

export const saveFrame = (id: AvatarFrameId, storage: Storage = sessionStorage): void => {
  try {
    storage.setItem(storageKey('avatar-frame', storage), id);
  } catch {
    // Storage full or blocked: the pick just won't survive a reload.
  }
};

/**
 * The line under a badge's bar, with its numbers written for `language`: every level reached, the count towards the next
 * goal, or the best time (in whole seconds, rounded up) for a time badge.
 */
export const progressText = ({ achievement, next, value }: AchievementState, language: Language): [MessageKey, MessageParams] => {
  const number = (n: number) => n.toLocaleString(language);
  const seconds = (ms: number) => number(Math.ceil(ms / 1000));
  if (next === null) return ['achievements.done', {}];
  if (achievement.lower) {
    return value === null ? ['achievements.fastNone', { goal: seconds(next) }] : ['achievements.fast', { value: seconds(value), goal: seconds(next) }];
  }
  return ['achievements.progress', { value: number(value ?? 0), goal: number(next) }];
};

/** The id of a badge on the profile, which a link (`/profile#badge-<id>`) opens it at. */
export const badgeAnchor = (id: AchievementId): string => `badge-${id}`;

/** The badge a profile address points at (`#badge-<id>`); null for any other hash. */
export const badgeFromHash = (hash: string): AchievementId | null =>
  ACHIEVEMENTS.find(({ id }) => `#${badgeAnchor(id)}` === hash)?.id ?? null;
