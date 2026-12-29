import type { RoundAction, RoundState } from '../types/listen';

/** Items in a round. */
export const ROUND_LENGTH = 10;

export const initialRound: RoundState = {
  phase: 'intro',
  kind: 'word',
  total: ROUND_LENGTH,
  item: null,
  typed: '',
  clue: false,
  clues: false,
  checking: false,
  reply: null,
  empty: false,
  notEnglish: false,
  answered: [],
  ended: false,
};

/** Longest answer kept: more than any sentence of the bank, so pasting a page doesn't slow the check. */
const MAX_TYPED = 200;

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading', clues: state.clues };
    case 'loaded':
      return {
        ...initialRound,
        phase: 'playing',
        kind: action.start.kind,
        total: action.start.total,
        item: action.start.item,
        clues: action.clues,
        clue: action.clues,
      };
    case 'type':
      return state.reply || state.checking ? state : { ...state, typed: action.text.slice(0, MAX_TYPED), empty: false, notEnglish: false };
    case 'clue':
      return state.reply ? state : { ...state, clue: true };
    case 'empty':
      return { ...state, empty: true, notEnglish: false };
    case 'notEnglish':
      return { ...state, empty: false, notEnglish: true };
    case 'checking':
      return { ...state, checking: true, empty: false, notEnglish: false };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply) return { ...state, checking: false };
      const { reply } = action;
      const answered = [...state.answered, { text: reply.text, typed: state.typed, mark: reply.mark, meaning: reply.meaning, uk: reply.uk }];
      return { ...state, checking: false, reply, answered };
    }
    case 'next':
      if (!state.reply) return state;
      if (state.reply.over || !state.reply.next) return { ...state, phase: 'finished' };
      return { ...state, item: state.reply.next, reply: null, typed: '', clue: state.clues, empty: false, notEnglish: false };
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
