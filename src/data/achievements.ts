import type { Achievement, AvatarFrame } from '../types/achievements';

/**
 * Every badge, platform first and then by game, as on Duolingo (levels of one badge), Quizlet (streaks, perfect rounds)
 * and Khan Academy (tiers). The counts come from the server (`my_achievements`); a level's goal is the count to reach.
 * The Memory Match badges reach their levels at the goals that unlock its card backs (`src/games/memory-match/utils/backs.ts`).
 */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'streak', group: 'platform', emoji: '🔥', metric: 'streak', levels: [3, 7, 30] },
  { id: 'regular', group: 'platform', emoji: '🎯', metric: 'results', levels: [10, 100, 500] },
  { id: 'explorer', group: 'platform', emoji: '🧭', metric: 'games', levels: [2, 4, 6] },
  { id: 'duelist', group: 'platform', emoji: '⚔️', metric: 'duelWins', levels: [1, 10, 50] },
  { id: 'earlyBird', group: 'platform', emoji: '🌅', metric: 'early', levels: [1] },
  { id: 'nightOwl', group: 'platform', emoji: '🦉', metric: 'night', levels: [1] },
  { id: 'photogenic', group: 'platform', emoji: '📸', metric: 'photo', levels: [1] },
  { id: 'wordHunter', group: 'word-builder', emoji: '🔎', metric: 'words', levels: [100, 1000, 5000] },
  { id: 'longWord', group: 'word-builder', emoji: '📏', metric: 'longWord', levels: [6, 7, 8] },
  { id: 'dailyWord', group: 'word-builder', emoji: '📅', metric: 'daily', levels: [1, 7, 30] },
  { id: 'speed', group: 'typing-speed-test', emoji: '⌨️', metric: 'typingWpm', levels: [30, 50, 70] },
  { id: 'flawless', group: 'typing-speed-test', emoji: '✨', metric: 'typingPerfect', levels: [1, 10] },
  { id: 'trapStreak', group: 'english-traps', emoji: '🪤', metric: 'trapsBest', levels: [10, 25, 50] },
  { id: 'grammarStreak', group: 'grammar-quiz', emoji: '📝', metric: 'grammarBest', levels: [10, 25, 50] },
  { id: 'firstTry', group: 'sentence-builder', emoji: '🔤', metric: 'sentences', levels: [25, 100, 500] },
  { id: 'memoryBoards', group: 'memory-match', emoji: '🃏', metric: 'memoryBoards', levels: [1, 10, 50] },
  { id: 'memoryClean', group: 'memory-match', emoji: '💎', metric: 'memoryClean', levels: [1, 10] },
  { id: 'memoryFast', group: 'memory-match', emoji: '⚡', metric: 'memoryFastestMs', levels: [60_000, 45_000, 30_000], lower: true },
  { id: 'pictureRounds', group: 'picture-match', emoji: '🖼️', metric: 'pictureRounds', levels: [1, 10, 50] },
  { id: 'pictureStars', group: 'picture-match', emoji: '⭐', metric: 'picturePerfect', levels: [1, 10, 25] },
  { id: 'diceRounds', group: 'word-dice', emoji: '🎲', metric: 'diceRounds', levels: [1, 10, 50] },
  { id: 'diceScore', group: 'word-dice', emoji: '🏆', metric: 'diceBest', levels: [20, 40, 70] },
  { id: 'diceLong', group: 'word-dice', emoji: '🐍', metric: 'diceLong', levels: [5, 6, 7] },
];

/** Every badge level there is: earning them all unlocks the gold frame. */
export const ALL_LEVELS = ACHIEVEMENTS.reduce((sum, { levels }) => sum + levels.length, 0);

/**
 * Avatar frames, unlocked by the badge levels earned in total (a collection to work towards, as Duolingo's golden
 * badges). Only the player sees their frame: on their photo in the header and on the profile.
 */
export const AVATAR_FRAMES: readonly AvatarFrame[] = [
  { id: 'none', levels: 0, className: 'bg-transparent' },
  { id: 'amber', levels: 1, className: 'bg-amber-400' },
  { id: 'emerald', levels: 5, className: 'bg-emerald-400' },
  { id: 'sky', levels: 12, className: 'bg-sky-400' },
  { id: 'rose', levels: 20, className: 'bg-rose-400' },
  { id: 'galaxy', levels: 30, className: 'bg-linear-to-br from-violet-500 via-fuchsia-400 to-sky-400' },
  { id: 'gold', levels: ALL_LEVELS, className: 'bg-linear-to-br from-amber-200 via-amber-400 to-amber-600' },
];
