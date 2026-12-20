import type { Card, Finish, LastAnswer, SwipeRound } from '../types/swipe';
import { PENALTY_SECONDS } from './deck';

/** `ended`: left with End game. `finishing`: the time (or the deck) is over and the result is on its way. */
type SwipePhase = 'intro' | 'loading' | 'playing' | 'finishing' | 'done' | 'ended' | 'failed';

export type SwipeState = {
  phase: SwipePhase;
  cards: readonly Card[];
  /** The card on top: the number of cards answered. */
  index: number;
  correct: number;
  wrong: number;
  /** When the time is over, in the browser's clock (3 seconds sooner after each wrong answer). */
  deadline: number | null;
  last: LastAnswer | null;
  finish: Finish | null;
};

export type SwipeAction =
  | { type: 'loading' }
  | { type: 'loaded'; round: SwipeRound; now: number }
  | { type: 'answered'; yes: boolean; right: boolean }
  | { type: 'timeUp' }
  | { type: 'finished'; finish: Finish | null }
  | { type: 'failed' }
  | { type: 'end' }
  | { type: 'endedWith'; finish: Finish | null }
  | { type: 'reset' };

export const initialSwipeState: SwipeState = { phase: 'intro', cards: [], index: 0, correct: 0, wrong: 0, deadline: null, last: null, finish: null };

export const reduceSwipe = (state: SwipeState, action: SwipeAction): SwipeState => {
  switch (action.type) {
    case 'loading':
      return { ...initialSwipeState, phase: 'loading' };
    case 'loaded':
      return {
        ...initialSwipeState,
        phase: 'playing',
        cards: action.round.cards,
        index: action.round.answered,
        correct: action.round.correct,
        wrong: action.round.wrong,
        deadline: action.now + action.round.msLeft,
      };
    case 'answered': {
      if (state.phase !== 'playing' || state.index >= state.cards.length) return state;
      const { yes, right } = action;
      return {
        ...state,
        index: state.index + 1,
        correct: state.correct + (right ? 1 : 0),
        wrong: state.wrong + (right ? 0 : 1),
        deadline: right || state.deadline === null ? state.deadline : state.deadline - PENALTY_SECONDS * 1000,
        last: { index: state.index, yes, right },
      };
    }
    case 'timeUp':
      return state.phase === 'playing' ? { ...state, phase: 'finishing' } : state;
    case 'finished':
      if (state.phase !== 'finishing') return state;
      return action.finish ? { ...state, phase: 'done', finish: action.finish, correct: action.finish.correct, wrong: action.finish.wrong } : { ...state, phase: 'failed' };
    case 'failed':
      // Only a round still being played or counted can be lost; one left with End game stays ended.
      return state.phase === 'loading' || state.phase === 'playing' || state.phase === 'finishing' ? { ...state, phase: 'failed' } : state;
    case 'end':
      return state.phase === 'playing' || state.phase === 'failed' ? { ...state, phase: 'ended', finish: null } : state;
    case 'endedWith':
      // What was answered before leaving (null when it couldn't be read: the ended screen shows the counts alone).
      return state.phase === 'ended' && action.finish ? { ...state, finish: action.finish, correct: action.finish.correct, wrong: action.finish.wrong } : state;
    case 'reset':
      return initialSwipeState;
    default:
      return state;
  }
};

/** Milliseconds left on the clock (never below 0). */
export const msLeft = (state: SwipeState, now: number): number => (state.deadline === null ? 0 : Math.max(0, state.deadline - now));

/** Whether the round is over: the time ran out or the deck did. */
export const isOver = (state: SwipeState, now: number): boolean => msLeft(state, now) === 0 || state.index >= state.cards.length;
