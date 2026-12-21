export const GAME_DURATION_SECONDS = 180;
export const MIN_WORD_LENGTH = 3;

/** The daily word's fixed rules: the same for everyone, whatever their own settings (the database uses them too). */
export const DAILY_DURATION_SECONDS = 180;
export const DAILY_MIN_LENGTH = 3;

/** The round lengths (minutes) and shortest words a round can have (the settings' and the leaderboards' choices). */
export const ROUND_MINUTES: readonly number[] = [1, 3, 5];
export const ROUND_MIN_LENGTHS: readonly number[] = [3, 4, 5];

/** The big words this tab played lately (`recentPicks`), skipped by the next random round. */
export const RECENT_WORDS_KEY = 'word-builder:recent';
