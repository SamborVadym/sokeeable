import type { Achievement, AvatarFrame } from '../types/achievements';

/**
 * Every badge, platform first and then by game, as on Duolingo (levels of one badge), Quizlet (streaks, perfect rounds)
 * and Khan Academy (tiers). The counts come from the server (`my_achievements`); a level's goal is the count to reach.
 * Levels climb steeply (Vadym: the first set was earned in a few days): the first level comes soon, the last takes months of
 * play, as Duolingo's last tiers do. A skill badge stops where the game does (a grammar run is at most 50 questions, a
 * Word Builder word is at most 8 letters since the big word doesn't count, a Word Dice word at most 10, an English Traps streak at most 50 since a run stops there). Card backs in
 * Memory Match keep their own, earlier goals (`src/games/memory-match/utils/backs.ts`).
 */
export const ACHIEVEMENTS: readonly Achievement[] = [
  { id: 'streak', group: 'platform', emoji: '🔥', metric: 'streak', levels: [3, 7, 30, 100, 365] },
  { id: 'listenRounds', group: 'listen-and-type', emoji: '🎧', metric: 'listenRounds', levels: [5, 25, 100, 300, 750] },
  { id: 'listenPerfect', group: 'listen-and-type', emoji: '👂', metric: 'listenPerfect', levels: [1, 10, 50, 150, 400] },
  { id: 'listenSentences', group: 'listen-and-type', emoji: '✍️', metric: 'listenSentences', levels: [10, 100, 500, 1500, 4000] },
  { id: 'phrasalRounds', group: 'phrasal-verbs', emoji: '🔗', metric: 'phrasalRounds', levels: [5, 25, 100, 300, 750] },
  { id: 'phrasalPerfect', group: 'phrasal-verbs', emoji: '🧷', metric: 'phrasalPerfect', levels: [1, 10, 50, 150, 400] },
  { id: 'phrasalRight', group: 'phrasal-verbs', emoji: '🗝️', metric: 'phrasalRight', levels: [50, 250, 1000, 3000, 8000] },
  { id: 'mistakesFixed', group: 'my-mistakes', emoji: '🩹', metric: 'mistakesFixed', levels: [10, 50, 200, 600, 1500] },
  { id: 'irregularRounds', group: 'irregular-verbs', emoji: '🕰️', metric: 'irregularRounds', levels: [5, 25, 100, 300, 750] },
  { id: 'irregularPerfect', group: 'irregular-verbs', emoji: '💯', metric: 'irregularPerfect', levels: [1, 10, 50, 150, 400] },
  { id: 'irregularVerbs', group: 'irregular-verbs', emoji: '📚', metric: 'irregularVerbs', levels: [25, 250, 1000, 3000, 8000] },
  { id: 'groupsRounds', group: 'word-groups', emoji: '🗂️', metric: 'groupsRounds', levels: [5, 25, 100, 300, 750] },
  { id: 'groupsPerfect', group: 'word-groups', emoji: '🎯', metric: 'groupsPerfect', levels: [1, 10, 50, 150, 400] },
  { id: 'groupsFound', group: 'word-groups', emoji: '🧺', metric: 'groupsFound', levels: [25, 250, 1000, 3000, 8000] },
  { id: 'tenseRounds', group: 'tense-detective', emoji: '🕵️', metric: 'tenseRounds', levels: [5, 25, 100, 300, 750] },
  { id: 'tensePerfect', group: 'tense-detective', emoji: '🔍', metric: 'tensePerfect', levels: [1, 10, 50, 150, 400] },
  { id: 'tenseSolved', group: 'tense-detective', emoji: '⏳', metric: 'tenseSolved', levels: [50, 250, 1000, 3000, 8000] },
  { id: 'verbRounds', group: 'verb-shuffle', emoji: '🔀', metric: 'verbRounds', levels: [5, 25, 100, 300, 750] },
  { id: 'verbPerfect', group: 'verb-shuffle', emoji: '🧩', metric: 'verbPerfect', levels: [1, 10, 50, 150, 400] },
  { id: 'verbRight', group: 'verb-shuffle', emoji: '✍️', metric: 'verbRight', levels: [50, 250, 1000, 3000, 8000] },
  { id: 'regular', group: 'platform', emoji: '🎯', metric: 'results', levels: [25, 100, 500, 1500, 5000] },
  { id: 'explorer', group: 'platform', emoji: '🧭', metric: 'games', levels: [2, 4, 6, 8, 10] },
  { id: 'duelist', group: 'platform', emoji: '⚔️', metric: 'duelWins', levels: [3, 15, 50, 150, 300] },
  { id: 'earlyBird', group: 'platform', emoji: '🌅', metric: 'early', levels: [1, 25, 100] },
  { id: 'nightOwl', group: 'platform', emoji: '🦉', metric: 'night', levels: [1, 25, 100] },
  { id: 'photogenic', group: 'platform', emoji: '📸', metric: 'photo', levels: [1] },
  { id: 'wordHunter', group: 'word-builder', emoji: '🔎', metric: 'words', levels: [250, 1000, 5000, 15_000, 50_000] },
  { id: 'longWord', group: 'word-builder', emoji: '📏', metric: 'longWord', levels: [6, 7, 8] },
  { id: 'dailyWord', group: 'word-builder', emoji: '📅', metric: 'daily', levels: [3, 7, 30, 100, 365] },
  { id: 'speed', group: 'typing-speed-test', emoji: '⌨️', metric: 'typingWpm', levels: [35, 50, 65, 80, 100] },
  { id: 'typingTests', group: 'typing-speed-test', emoji: '⏱️', metric: 'typingTests', levels: [10, 50, 150, 400, 1000] },
  { id: 'flawless', group: 'typing-speed-test', emoji: '✨', metric: 'typingPerfect', levels: [3, 10, 50, 150] },
  { id: 'trapRuns', group: 'english-traps', emoji: '🧀', metric: 'trapsRuns', levels: [10, 50, 150, 400, 1000] },
  { id: 'trapStreak', group: 'english-traps', emoji: '🪤', metric: 'trapsBest', levels: [10, 20, 30, 40, 50] },
  { id: 'grammarRuns', group: 'grammar-quiz', emoji: '📚', metric: 'grammarRuns', levels: [10, 50, 150, 400, 1000] },
  { id: 'grammarStreak', group: 'grammar-quiz', emoji: '📝', metric: 'grammarBest', levels: [20, 35, 50] },
  { id: 'firstTry', group: 'sentence-builder', emoji: '🔤', metric: 'sentences', levels: [50, 200, 750, 2000, 5000] },
  { id: 'memoryBoards', group: 'memory-match', emoji: '🃏', metric: 'memoryBoards', levels: [10, 50, 150, 400, 1000] },
  { id: 'memoryClean', group: 'memory-match', emoji: '💎', metric: 'memoryClean', levels: [5, 25, 100, 300] },
  { id: 'memoryFast', group: 'memory-match', emoji: '⚡', metric: 'memoryFastestMs', levels: [60_000, 45_000, 35_000, 28_000, 22_000], lower: true },
  { id: 'pictureRounds', group: 'picture-match', emoji: '🖼️', metric: 'pictureRounds', levels: [10, 50, 150, 400, 1000] },
  { id: 'pictureStars', group: 'picture-match', emoji: '⭐', metric: 'picturePerfect', levels: [5, 25, 100, 250, 500] },
  { id: 'diceRounds', group: 'word-dice', emoji: '🎲', metric: 'diceRounds', levels: [10, 50, 150, 400, 1000] },
  { id: 'diceScore', group: 'word-dice', emoji: '🏆', metric: 'diceBest', levels: [25, 40, 60, 80, 100] },
  { id: 'diceLong', group: 'word-dice', emoji: '🐍', metric: 'diceLong', levels: [6, 7, 8, 9, 10] },
  { id: 'swipeRounds', group: 'swipe-cards', emoji: '👆', metric: 'swipeRounds', levels: [10, 50, 150, 400, 1000] },
  { id: 'swipeScore', group: 'swipe-cards', emoji: '⚡', metric: 'swipeBest', levels: [15, 25, 35, 45, 55] },
  { id: 'swipeClean', group: 'swipe-cards', emoji: '🎯', metric: 'swipeClean', levels: [1, 10, 50, 150] },
  { id: 'guessSolved', group: 'guess-the-word', emoji: '🔠', metric: 'guessSolved', levels: [10, 50, 150, 400, 1000] },
  { id: 'guessSharp', group: 'guess-the-word', emoji: '🎯', metric: 'guessSharp', levels: [1, 10, 50, 150, 400] },
  { id: 'guessStreak', group: 'guess-the-word', emoji: '📆', metric: 'guessStreak', levels: [3, 7, 30, 100, 365] },
];

/** Every badge level there is: earning them all unlocks the gold frame. */
export const ALL_LEVELS = ACHIEVEMENTS.reduce((sum, { levels }) => sum + levels.length, 0);

/**
 * Avatar frames, unlocked by the badge levels earned in total (a collection to work towards, as Duolingo's golden
 * badges). Only the player sees their frame: on their photo in the header and on the profile.
 */
export const AVATAR_FRAMES: readonly AvatarFrame[] = [
  { id: 'none', levels: 0, className: 'bg-transparent' },
  { id: 'amber', levels: 3, className: 'bg-amber-400' },
  { id: 'emerald', levels: 15, className: 'bg-emerald-400' },
  { id: 'sky', levels: 35, className: 'bg-sky-400' },
  { id: 'rose', levels: 55, className: 'bg-rose-400' },
  { id: 'galaxy', levels: 75, className: 'bg-linear-to-br from-violet-500 via-fuchsia-400 to-sky-400' },
  { id: 'gold', levels: ALL_LEVELS, className: 'bg-linear-to-br from-amber-200 via-amber-400 to-amber-600' },
];
