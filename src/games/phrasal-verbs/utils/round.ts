import type { RoundAction, RoundState } from '../types/phrasal';

/** Sentences in a round. */
export const ROUND_LENGTH = 10;

/** What the tab dealt lately (sentences), so the next round starts with fresh ones. */
export const RECENT_KEY = 'phrasal-verbs:recent';

export const initialRound: RoundState = {
  phase: 'intro',
  total: ROUND_LENGTH,
  item: null,
  picked: null,
  checking: false,
  reply: null,
  answered: [],
  ended: false,
};

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading' };
    case 'loaded':
      return { ...initialRound, phase: 'playing', total: action.start.total, item: action.start.item };
    case 'checking':
      return state.picked !== null ? state : { ...state, picked: action.picked, checking: true };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply || state.item === null || state.picked === null) return { ...state, checking: false };
      const { reply } = action;
      const { answer, correct, phrase, meaning, uk } = reply;
      const answered = [...state.answered, { sentence: state.item.sentence, picked: state.picked, answer, correct, phrase, meaning, uk }];
      return { ...state, checking: false, reply, answered };
    }
    case 'next':
      if (!state.reply) return state;
      if (state.reply.over || !state.reply.next) return { ...state, phase: 'finished' };
      return { ...state, item: state.reply.next, reply: null, picked: null };
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
