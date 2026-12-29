import type { MistakeGame } from '../../../types/mistakes';

/** The games whose questions are a choice: Grammar Quiz, English Traps, and Phrasal Verbs (a sentence with a gap and four words). */
type ChoiceGame = Exclude<MistakeGame, 'sentence-builder' | 'listen-and-type' | 'irregular-verbs'>;

/**
 * A multiple-choice question (Grammar Quiz, English Traps, Phrasal Verbs), a sentence to put in order (Sentence Builder),
 * a word or sentence to hear and type (Listen & Type; its text comes along, because the browser reads it aloud), or a
 * verb whose two past forms are typed (Irregular Verbs; the translation is in the language picked there, if any).
 */
export type MistakeItem =
  | { pos: number; game: ChoiceGame; kind: 'choice'; level: string; prompt: string; options: readonly string[] }
  | { pos: number; game: 'sentence-builder'; kind: 'order'; level: string; tiles: readonly string[]; ending: string; translationUk: string }
  | { pos: number; game: 'listen-and-type'; kind: 'listen'; level: string; text: string; sentence: boolean; meaning: string | null; uk: string | null }
  | { pos: number; game: 'irregular-verbs'; kind: 'forms'; level: string; base: string; meaning: string; translation: string | null };

/** A Phrasal Verbs answer's whole verb, its English meaning and Ukrainian translation. */
export type PhraseHelp = { phrase: string; meaning: string; uk: string };

/** The start of a round: the run, how many questions it has, the first one, and the mistakes left in total. */
export type MistakeStart = { run: string; total: number; item: MistakeItem; left: number };

/**
 * What an answer showed: the right option and its explanation (Phrasal Verbs: the whole verb instead), the right sentence
 * and its translation, the text to type, or a verb's right forms and which of the two typed were right.
 */
export type MistakeReveal =
  | { kind: 'choice'; answer: string; explanationUk: string | null; explanationEn: string | null; example: string | null; phrase: PhraseHelp | null }
  | { kind: 'forms'; past: readonly string[]; participle: readonly string[]; pastRight: boolean; participleRight: boolean }
  | { kind: 'order'; words: readonly string[]; ending: string; translationUk: string }
  | { kind: 'listen'; text: string; accept: readonly string[]; meaning: string | null; uk: string | null };

/** How an answer went: right, right after the clue (Listen & Type: put right, no point), or wrong. */
export type Mark = 'r' | 'c' | 'w';

/** The reply to an answer; at the end it also says whether the round counts, its points and the mistakes left. */
export type MistakeReply = {
  correct: boolean;
  mark: Mark;
  reveal: MistakeReveal;
  right: number;
  over: boolean;
  next: MistakeItem | null;
  counted: boolean;
  points: number;
  left: number | null;
};

/** A question once answered, for the end screen. */
export type Answered = { item: MistakeItem; correct: boolean; mark: Mark; reveal: MistakeReveal; given: string };

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed' | 'empty';

export type RoundState = {
  phase: Phase;
  total: number;
  item: MistakeItem | null;
  /** The option picked (a choice), or the tiles placed so far by their index (a sentence). */
  picked: string | null;
  placed: readonly number[];
  /** What was typed (a listen, or a verb's past simple), the past participle typed, and whether a listen's clue is open. */
  typed: string;
  participle: string;
  clue: boolean;
  /** The clue opens by itself on every listen (the browser has no English voice). */
  autoClue: boolean;
  checking: boolean;
  /** "Check" was pressed with a letter that isn't English in what was typed (the keyboard was on another layout). */
  notEnglish: boolean;
  reply: MistakeReply | null;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'empty' }
  | { type: 'notEnglish' }
  | { type: 'loaded'; start: MistakeStart; autoClue: boolean }
  | { type: 'pick'; option: string }
  | { type: 'place'; tile: number }
  | { type: 'remove'; position: number }
  | { type: 'clear' }
  | { type: 'type'; text: string }
  | { type: 'typeParticiple'; text: string }
  | { type: 'clue' }
  | { type: 'checking' }
  | { type: 'replied'; reply: MistakeReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };
