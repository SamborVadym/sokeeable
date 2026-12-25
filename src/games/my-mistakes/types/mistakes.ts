import type { MistakeGame } from '../../../types/mistakes';

/** The games whose questions are a choice: Grammar Quiz, English Traps, and Swipe Cards (a word and three definitions). */
type ChoiceGame = Exclude<MistakeGame, 'sentence-builder' | 'listen-and-type'>;

/**
 * A multiple-choice question (Grammar Quiz, English Traps, Swipe Cards), a sentence to put in order (Sentence Builder),
 * or a word or sentence to hear and type (Listen & Type; its text comes along, because the browser reads it aloud).
 */
export type MistakeItem =
  | { pos: number; game: ChoiceGame; kind: 'choice'; level: string; prompt: string; options: readonly string[] }
  | { pos: number; game: 'sentence-builder'; kind: 'order'; level: string; tiles: readonly string[]; ending: string; translationUk: string }
  | { pos: number; game: 'listen-and-type'; kind: 'listen'; level: string; text: string; sentence: boolean; meaning: string | null; uk: string | null };

/** The start of a round: the run, how many questions it has, the first one, and the mistakes left in total. */
export type MistakeStart = { run: string; total: number; item: MistakeItem; left: number };

/** What an answer showed: the right option and its explanation (Swipe Cards has none), the right sentence and its translation, or the text to type. */
export type MistakeReveal =
  | { kind: 'choice'; answer: string; explanationUk: string | null; explanationEn: string | null; example: string | null }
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
  /** What was typed (a listen), and whether its clue is open. */
  typed: string;
  clue: boolean;
  /** The clue opens by itself on every listen (the browser has no English voice). */
  autoClue: boolean;
  checking: boolean;
  reply: MistakeReply | null;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'empty' }
  | { type: 'loaded'; start: MistakeStart; autoClue: boolean }
  | { type: 'pick'; option: string }
  | { type: 'place'; tile: number }
  | { type: 'remove'; position: number }
  | { type: 'clear' }
  | { type: 'type'; text: string }
  | { type: 'clue' }
  | { type: 'checking' }
  | { type: 'replied'; reply: MistakeReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };
