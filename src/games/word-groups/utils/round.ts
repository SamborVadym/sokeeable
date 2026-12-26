import { shuffle } from '../../../utils/seededRandom';
import type { RoundAction, RoundState } from '../types/groups';

/** How long the picked tiles of a found group hop, one after another (the last tile's hop ends by then). */
export const HOP_MS = 650;

/** How long the tiles slide to their new places (a found group to the top row, the others around it, a shuffle). */
export const GATHER_MS = 600;

/** How long the gathered tiles close up and their words fade before the group's bar takes their place. */
export const MERGE_MS = 200;

/** How long the picked tiles shake after a mistake. */
export const SHAKE_MS = 450;

/** Mistakes a player may make in a round, in both sizes. The same as `group_tries()` in the database. */
export const TRIES = 4;

export const initialRound: RoundState = {
  phase: 'intro',
  size: 4,
  words: [],
  selected: [],
  found: [],
  missed: [],
  tries: TRIES,
  mistakes: 0,
  checking: false,
  last: null,
  over: false,
  counted: false,
  points: 0,
  ended: false,
  motion: null,
};

/** The words in the order shown, with the found ones taken off the board. */
const without = (words: readonly string[], gone: readonly string[]): string[] => words.filter((word) => !gone.includes(word));

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, size: state.size, phase: 'loading' };
    case 'loaded': {
      const { size, words, tries } = action.start;
      return { ...initialRound, phase: 'playing', size, words, tries };
    }
    case 'toggle': {
      if (state.phase !== 'playing' || state.over || state.checking || !state.words.includes(action.word)) return state;
      if (state.selected.includes(action.word)) return { ...state, selected: state.selected.filter((word) => word !== action.word), last: null };
      if (state.selected.length >= state.size) return state;
      return { ...state, selected: [...state.selected, action.word], last: null };
    }
    case 'clear':
      return state.checking ? state : { ...state, selected: [], last: null };
    case 'shuffle':
      return state.over ? state : { ...state, words: shuffle(state.words, action.random) };
    case 'checking':
      return { ...state, checking: true };
    case 'motion':
      return { ...state, motion: action.motion };
    case 'gather':
      // The picked tiles move to the top row, in the order picked, where the group's bar will be.
      return { ...state, words: [...state.selected, ...without(state.words, state.selected)], motion: 'gather' };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.over) return { ...state, checking: false };
      const { reply } = action;
      const found = reply.group ? [...state.found, reply.group] : state.found;
      const gone = [...found, ...reply.rest].flatMap(({ words }) => words);
      const mistakes = reply.verdict === 'near' || reply.verdict === 'wrong' ? state.mistakes + 1 : state.mistakes;
      return {
        ...state,
        checking: false,
        found,
        missed: reply.rest,
        words: without(state.words, gone),
        // A wrong guess stays picked, so the player can change one word and try again.
        selected: reply.verdict === 'right' || reply.over ? [] : state.selected,
        tries: reply.tries,
        mistakes,
        last: reply.verdict,
        over: reply.over,
        counted: reply.counted,
        points: reply.points,
        motion: mistakes > state.mistakes ? 'shake' : null,
      };
    }
    case 'finish':
      return state.over ? { ...state, phase: 'finished' } : state;
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
