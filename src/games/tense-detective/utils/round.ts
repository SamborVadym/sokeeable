import type { RoundAction, RoundState } from '../types/tense';

/** Situations in a round. */
export const ROUND_LENGTH = 10;

/** What the tab dealt lately (the right sentences, the situations' keys), so the next round starts with fresh ones. */
export const RECENT_KEY = 'tense-detective:recent';

export const initialRound: RoundState = {
  phase: 'intro',
  lesson: 1,
  total: ROUND_LENGTH,
  item: null,
  meaningPicked: null,
  meaning: null,
  picked: null,
  checking: false,
  reply: null,
  answered: [],
  ended: false,
};

/** A situation's state before any answer. */
const fresh = { meaningPicked: null, meaning: null, picked: null, checking: false, reply: null } as const;

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'open':
      return { ...initialRound, phase: 'lesson', lesson: action.lesson };
    case 'close':
      return initialRound;
    case 'loading':
      return { ...initialRound, phase: 'loading', lesson: action.lesson };
    case 'loaded':
      return { ...initialRound, phase: 'playing', lesson: action.start.lesson, total: action.start.total, item: action.start.item };
    case 'meaningChecking':
      if (state.phase !== 'playing' || !state.item?.meaning || state.meaningPicked !== null) return state;
      return { ...state, meaningPicked: action.tense, checking: true };
    case 'meaningReplied':
      if (state.meaningPicked === null || state.meaning) return { ...state, checking: false };
      return { ...state, meaning: action.reply, checking: false };
    case 'checking':
      if (state.phase !== 'playing' || state.picked !== null || (state.item?.meaning && !state.meaning)) return state;
      return { ...state, picked: action.picked, checking: true };
    case 'failed':
      return { ...state, checking: false, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply || state.item === null || state.picked === null) return { ...state, checking: false };
      const { reply } = action;
      const { lesson, situation } = state.item;
      const answered = [
        ...state.answered,
        { lesson, situation, picked: state.picked, answer: reply.answer, tense: reply.tense, mark: reply.mark, whyEn: reply.whyEn, whyUk: reply.whyUk },
      ];
      return { ...state, checking: false, reply, answered };
    }
    case 'next':
      if (!state.reply) return state;
      if (state.reply.over || !state.reply.next) return { ...state, phase: 'finished' };
      return { ...state, ...fresh, item: state.reply.next };
    case 'ended':
      return { ...state, phase: 'finished', checking: false, ended: true };
  }
};
