import type { Answered, MistakeItem, RoundAction, RoundState } from '../types/mistakes';
import { sentenceText } from './sentence';

export const initialRound: RoundState = {
  phase: 'intro',
  total: 0,
  item: null,
  picked: null,
  placed: [],
  typed: '',
  participle: '',
  clue: false,
  autoClue: false,
  checking: false,
  notEnglish: false,
  reply: null,
  answered: [],
  ended: false,
};

/** The question can still be answered: shown, not being checked, not answered yet. */
const open = (state: RoundState): boolean => state.phase === 'playing' && state.item !== null && !state.checking && state.reply === null;

/** What the player gave, as text for the end screen: the option, the sentence they built, or what they typed. */
const givenText = (item: MistakeItem, state: RoundState): string => {
  if (item.kind === 'choice') return state.picked ?? '';
  if (item.kind === 'listen') return state.typed;
  if (item.kind === 'forms') return `${state.typed.trim()} / ${state.participle.trim()}`;
  return sentenceText(state.placed.map((index) => item.tiles[index] as string), item.ending);
};

/** A new question's clue: open from the start on a listen when the browser can't read it aloud. */
const clueFor = (item: MistakeItem, autoClue: boolean): boolean => autoClue && item.kind === 'listen';

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading' };
    case 'empty':
      return { ...initialRound, phase: 'empty' };
    case 'loaded':
      return {
        ...initialRound,
        phase: 'playing',
        total: action.start.total,
        item: action.start.item,
        autoClue: action.autoClue,
        clue: clueFor(action.start.item, action.autoClue),
      };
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
    case 'type':
      return open(state) && (state.item?.kind === 'listen' || state.item?.kind === 'forms') ? { ...state, typed: action.text.slice(0, 200), notEnglish: false } : state;
    case 'typeParticiple':
      return open(state) && state.item?.kind === 'forms' ? { ...state, participle: action.text.slice(0, 40), notEnglish: false } : state;
    case 'clue':
      return open(state) && state.item?.kind === 'listen' ? { ...state, clue: true } : state;
    case 'notEnglish':
      return open(state) ? { ...state, notEnglish: true } : state;
    case 'checking':
      return { ...state, checking: true, notEnglish: false };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply || !state.item) return { ...state, checking: false };
      const { reply } = action;
      const answered: Answered = { item: state.item, correct: reply.correct, mark: reply.mark, reveal: reply.reveal, given: givenText(state.item, state) };
      return { ...state, checking: false, reply, answered: [...state.answered, answered] };
    }
    case 'next':
      if (!state.reply) return state;
      if (state.reply.over || !state.reply.next) return { ...state, phase: 'finished' };
      return { ...state, item: state.reply.next, reply: null, picked: null, placed: [], typed: '', participle: '', notEnglish: false, clue: clueFor(state.reply.next, state.autoClue) };
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
