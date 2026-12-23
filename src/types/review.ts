/** An answer in the word review: didn't know, not sure, knew it. */
export type ReviewGrade = 'again' | 'hard' | 'good';

/** A saved word due for review: its step (0-6, higher waits longer) and how often it was reviewed. */
export type ReviewWord = { word: string; box: number; reviews: number };

/** Today's words to review (at most one session's worth) and how many are due in all. */
export type ReviewQueue = { due: number; words: ReviewWord[] };

/** For the home page: how many saved words are due today and how many are saved. */
export type ReviewSummary = { due: number; saved: number };
