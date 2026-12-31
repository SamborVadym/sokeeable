import type { RoundAction, RoundState } from '../types/verbs';
import { emptyPlacing, isFull, tapForm, tapGap } from './placing';

/** Puzzles in a round. */
export const ROUND_LENGTH = 5;

/** What the tab dealt lately (puzzle ids), so the next round starts with fresh ones. */
export const RECENT_KEY = 'verb-shuffle:recent';

export const initialRound: RoundState = {
  phase: 'intro',
  mode: 'easy',
  total: ROUND_LENGTH,
  puzzle: null,
  placing: emptyPlacing,
  checking: false,
  reply: null,
  answered: [],
  ended: false,
};

/** Whether forms can still be moved: a puzzle on screen, not sent yet. */
const placingOpen = (state: RoundState): boolean => state.phase === 'playing' && state.puzzle !== null && !state.checking && state.reply === null;

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading', mode: action.mode };
    case 'loaded':
      return { ...initialRound, phase: 'playing', mode: action.start.mode, total: action.start.total, puzzle: action.start.puzzle };
    case 'tapForm':
      if (!placingOpen(state) || !state.puzzle?.forms.includes(action.form)) return state;
      return { ...state, placing: tapForm(state.placing, action.form) };
    case 'tapGap':
      if (!placingOpen(state) || action.index < 0 || action.index >= 3) return state;
      return { ...state, placing: tapGap(state.placing, action.index) };
    case 'checking':
      if (!placingOpen(state) || !isFull(state.placing)) return state;
      return { ...state, checking: true, placing: { ...state.placing, picked: null } };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply || state.puzzle === null) return { ...state, checking: false };
      const { puzzle, placing } = state;
      const answered = [
        ...state.answered,
        ...action.reply.results.map((result, index) => ({
          ...result,
          verb: puzzle.verb,
          sentence: puzzle.sentences[index] ?? '',
          placed: placing.placed[index] ?? '',
        })),
      ];
      return { ...state, checking: false, reply: action.reply, answered };
    }
    case 'next':
      if (!state.reply) return state;
      if (state.reply.over || !state.reply.next) return { ...state, phase: 'finished' };
      return { ...state, puzzle: state.reply.next, placing: emptyPlacing, reply: null };
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
