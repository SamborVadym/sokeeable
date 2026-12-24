import type { MistakeGame } from '../../../types/mistakes';

/** A multiple-choice question (Grammar Quiz, English Traps) or a sentence to put in order (Sentence Builder). */
export type MistakeItem =
  | { pos: number; game: Exclude<MistakeGame, 'sentence-builder'>; kind: 'choice'; level: string; prompt: string; options: readonly string[] }
  | { pos: number; game: 'sentence-builder'; kind: 'order'; level: string; tiles: readonly string[]; ending: string; translationUk: string };

/** The start of a round: the run, how many questions it has, the first one, and the mistakes left in total. */
export type MistakeStart = { run: string; total: number; item: MistakeItem; left: number };

/** What an answer showed: the right option and its explanation, or the right sentence and its translation. */
export type MistakeReveal =
  | { kind: 'choice'; answer: string; explanationUk: string; explanationEn: string | null; example: string | null }
  | { kind: 'order'; words: readonly string[]; ending: string; translationUk: string };

/** The reply to an answer; at the end it also says whether the round counts, its points and the mistakes left. */
export type MistakeReply = {
  correct: boolean;
  reveal: MistakeReveal;
  right: number;
  over: boolean;
  next: MistakeItem | null;
  counted: boolean;
  points: number;
  left: number | null;
};

/** A question once answered, for the end screen. */
export type Answered = { item: MistakeItem; correct: boolean; reveal: MistakeReveal; given: string };

type Phase = 'intro' | 'loading' | 'playing' | 'finished' | 'failed' | 'empty';

export type RoundState = {
  phase: Phase;
  total: number;
  item: MistakeItem | null;
  /** The option picked (a choice), or the tiles placed so far by their index (a sentence). */
  picked: string | null;
  placed: readonly number[];
  checking: boolean;
  reply: MistakeReply | null;
  answered: readonly Answered[];
  /** The player left with End game: the end screen shows what they did, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'empty' }
  | { type: 'loaded'; start: MistakeStart }
  | { type: 'pick'; option: string }
  | { type: 'place'; tile: number }
  | { type: 'remove'; position: number }
  | { type: 'clear' }
  | { type: 'checking' }
  | { type: 'replied'; reply: MistakeReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'ended' };
