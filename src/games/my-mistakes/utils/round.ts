import type { Answered, MistakeItem, RoundAction, RoundState } from '../types/mistakes';
import { sentenceText } from './sentence';

export const initialRound: RoundState = {
  phase: 'intro',
  total: 0,
  item: null,
  picked: null,
  placed: [],
  checking: false,
  reply: null,
  answered: [],
  ended: false,
};

/** The question can still be answered: shown, not being checked, not answered yet. */
const open = (state: RoundState): boolean => state.phase === 'playing' && state.item !== null && !state.checking && state.reply === null;

/** What the player gave, as text for the end screen: the option, or the sentence they built. */
const givenText = (item: MistakeItem, state: RoundState): string =>
  item.kind === 'choice' ? (state.picked ?? '') : sentenceText(state.placed.map((index) => item.tiles[index] as string), item.ending);

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading' };
    case 'empty':
      return { ...initialRound, phase: 'empty' };
    case 'loaded':
      return { ...initialRound, phase: 'playing', total: action.start.total, item: action.start.item };
    case 'pick':
      return open(state) && state.item?.kind === 'choice' ? { ...state, picked: action.option } : state;
    case 'place':
      return open(state) && state.item?.kind === 'order' && action.tile >= 0 && action.tile < state.item.tiles.length && !state.placed.includes(action.tile)
        ? { ...state, placed: [...state.placed, action.tile] }
        : state;
    case 'remove':
      return open(state) ? { ...state, placed: state.placed.filter((_, position) => position !== action.position) } : state;
    case 'clear':
      return open(state) ? { ...state, placed: [] } : state;
    case 'checking':
      return { ...state, checking: true };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply || !state.item) return { ...state, checking: false };
      const { reply } = action;
      const answered: Answered = { item: state.item, correct: reply.correct, reveal: reply.reveal, given: givenText(state.item, state) };
      return { ...state, checking: false, reply, answered: [...state.answered, answered] };
    }
    case 'next':
      if (!state.reply) return state;
      if (state.reply.over || !state.reply.next) return { ...state, phase: 'finished' };
      return { ...state, item: state.reply.next, reply: null, picked: null, placed: [] };
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
