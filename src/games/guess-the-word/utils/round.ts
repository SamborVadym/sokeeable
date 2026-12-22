import type { Feedback, Guess, GuessFinish, GuessReply, GuessRound } from '../types/guess';
import { MAX_TRIES, WORD_LENGTH } from './marks';

/** `finishing`: the round is over and the word is on its way. `ended`: left with End game. */
type GuessPhase = 'intro' | 'loading' | 'playing' | 'finishing' | 'done' | 'failed';

export type GuessState = {
  phase: GuessPhase;
  daily: string | null;
  number: number | null;
  guesses: readonly Guess[];
  /** The letters typed for the next try. */
  typed: string;
  /** A try is on its way to the server. */
  checking: boolean;
  feedback: Feedback | null;
  finish: GuessFinish | null;
  /** The word of the day was played before (in this tab or on the account), so its result shows again, not a round. */
  kept: boolean;
};

export type GuessAction =
  | { type: 'loading' }
  | { type: 'loaded'; round: GuessRound }
  | { type: 'type'; letter: string }
  | { type: 'back' }
  | { type: 'sent' }
  | { type: 'replied'; reply: GuessReply | null }
  | { type: 'rejected'; reason: Feedback['reason'] }
  | { type: 'finished'; finish: GuessFinish | null }
  | { type: 'shown'; finish: GuessFinish }
  | { type: 'end' }
  | { type: 'failed' }
  | { type: 'reset' };

export const initialGuessState: GuessState = {
  phase: 'intro',
  daily: null,
  number: null,
  guesses: [],
  typed: '',
  checking: false,
  feedback: null,
  finish: null,
  kept: false,
};

let feedbackId = 0;
const feedbackOf = (reason: Feedback['reason']): Feedback => {
  feedbackId += 1;
  return { id: feedbackId, reason };
};

const editable = (state: GuessState): boolean => state.phase === 'playing' && !state.checking;

export const reduceGuess = (state: GuessState, action: GuessAction): GuessState => {
  switch (action.type) {
    case 'loading':
      return { ...initialGuessState, phase: 'loading' };
    case 'loaded':
      return {
        ...initialGuessState,
        phase: action.round.over ? 'finishing' : 'playing',
        daily: action.round.daily,
        number: action.round.number,
        guesses: action.round.guesses,
        kept: action.round.over,
      };
    case 'type':
      if (!editable(state) || state.typed.length >= WORD_LENGTH || !/^[a-z]$/.test(action.letter)) return state;
      return { ...state, typed: state.typed + action.letter, feedback: null };
    case 'back':
      return editable(state) ? { ...state, typed: state.typed.slice(0, -1), feedback: null } : state;
    case 'sent':
      return state.phase === 'playing' ? { ...state, checking: true } : state;
    case 'rejected':
      return state.phase === 'playing' ? { ...state, checking: false, feedback: feedbackOf(action.reason) } : state;
    case 'replied': {
      if (state.phase !== 'playing') return state;
      const { reply } = action;
      if (!reply) return { ...state, phase: 'failed', checking: false };
      if (!reply.ok) return { ...state, checking: false, feedback: feedbackOf(reply.reason) };
      const guesses = [...state.guesses, { word: reply.word, marks: reply.marks }];
      return { ...state, guesses, typed: '', checking: false, feedback: null, phase: reply.over || guesses.length >= MAX_TRIES ? 'finishing' : 'playing' };
    }
    case 'finished':
      if (state.phase !== 'finishing') return state;
      return action.finish ? { ...state, phase: 'done', finish: action.finish, guesses: action.finish.guesses } : { ...state, phase: 'failed' };
    case 'shown':
      // A result kept from before (the word of the day this tab played already).
      return { ...initialGuessState, phase: 'done', daily: action.finish.daily, number: action.finish.number, guesses: action.finish.guesses, finish: action.finish, kept: true };
    case 'end':
      return state.phase === 'playing' || state.phase === 'failed' ? { ...state, phase: 'finishing', typed: '', checking: false } : state;
    case 'failed':
      return { ...state, phase: 'failed', checking: false };
    case 'reset':
      return initialGuessState;
    default:
      return state;
  }
};
