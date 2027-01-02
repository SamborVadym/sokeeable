/** A tense (or way of talking about the future) that a lesson compares. */
export type Tense =
  | 'present-simple'
  | 'present-continuous'
  | 'past-simple'
  | 'past-continuous'
  | 'present-perfect'
  | 'present-perfect-continuous'
  | 'will'
  | 'going-to'
  | 'past-perfect';

/** The three forms a tense's formula is shown in. */
export type Form = 'positive' | 'negative' | 'question';

/**
 * The seven lessons; 0 is the mixed round of all of them (no meaning question). An id never changes (runs, My Mistakes and
 * the bank keep it), so lesson 7 (Present Simple or Past Simple, added later) is shown first: `LESSON_IDS` gives the order.
 */
export type LessonId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type RoundLesson = LessonId | 0;

/** How a tense's timeline looks (the `Timeline` component draws each one). */
export type TimelineShape =
  | 'habit'
  | 'now'
  | 'past-point'
  | 'past-bar'
  | 'up-to-now'
  | 'up-to-now-bar'
  | 'decision'
  | 'plan'
  | 'arrangement'
  | 'before-past';

/** One tense as a lesson teaches it: its timeline, the words that often go with it, and example sentences (English), one of them maybe with a note. */
type LessonTense = {
  tense: Tense;
  shape: TimelineShape;
  signals: readonly string[];
  examples: readonly string[];
  /** The example that gets a note after it, in the explanation's language (`lesson.<id>.note.<tense>`). */
  noted?: string;
};

/** A lesson: the tenses it compares (two, or three for the future). Its texts are `lesson.<id>.*` in the locale files. */
export type Lesson = { id: LessonId; tenses: readonly LessonTense[] };

/** A situation of the bank, as `scripts/tense-detective/items.txt` writes it (the bundled copy, `data/items.json`). */
export type BankItem = {
  lesson: LessonId;
  /** The right sentence (also the situation's key) and its tense. */
  sentence: string;
  tense: Tense;
  /** The other sentence: the same words in a tense that doesn't fit. */
  wrong: string;
  wrongTense: Tense;
  situation: string;
  /** Why the right tense fits, in English and in Ukrainian. */
  whyEn: string;
  whyUk: string;
};

/** The situation being played: its place in the round (1-10), its lesson, the situation and the two sentences in a mixed order; `meaning`: whether the meaning question comes first (every lesson but the mixed round). */
export type TenseItem = { pos: number; lesson: LessonId; situation: string; options: readonly string[]; meaning: boolean };

/** The reply to the meaning question: whether it was right, and the right tense. */
export type MeaningReply = { correct: boolean; tense: Tense };

/** How a situation went: 'r' solved (meaning and sentence right), 'h' the right sentence after a wrong meaning, 'w' the wrong sentence. */
export type Mark = 'r' | 'h' | 'w';

/** The reply to a sentence: how it went, the right sentence, its tense and why, the count so far, and the next situation (null at the end). */
export type SentenceReply = {
  correct: boolean;
  mark: Mark;
  answer: string;
  tense: Tense;
  whyEn: string;
  whyUk: string;
  /** Situations solved so far. */
  right: number;
  over: boolean;
  next: TenseItem | null;
  /** At the end: whether the round counts (league points, badges), and its points. */
  counted: boolean;
  points: number;
};

/** A situation once answered, for the round's end. */
export type Answered = {
  lesson: LessonId;
  situation: string;
  picked: string;
  answer: string;
  tense: Tense;
  mark: Mark;
  whyEn: string;
  whyUk: string;
};

/** The start of a round: the run (`local` without the server), its lesson, how many situations, and the first one. */
export type TenseStart = { run: string; lesson: RoundLesson; total: number; item: TenseItem };

type Phase = 'intro' | 'lesson' | 'loading' | 'playing' | 'finished' | 'failed';

export type RoundState = {
  phase: Phase;
  /** The lesson picked on the start screen (its explanation shows), then the round's. */
  lesson: RoundLesson;
  total: number;
  item: TenseItem | null;
  /** The meaning the player picked for the current situation, and the reply to it. */
  meaningPicked: Tense | null;
  meaning: MeaningReply | null;
  /** The sentence the player picked, while it is checked and after. */
  picked: string | null;
  checking: boolean;
  reply: SentenceReply | null;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'open'; lesson: RoundLesson }
  | { type: 'close' }
  | { type: 'loading'; lesson: RoundLesson }
  | { type: 'loaded'; start: TenseStart }
  | { type: 'meaningChecking'; tense: Tense }
  | { type: 'meaningReplied'; reply: MeaningReply }
  | { type: 'checking'; picked: string }
  | { type: 'replied'; reply: SentenceReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };
