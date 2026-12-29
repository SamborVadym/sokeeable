import type { RoundAction, RoundState } from '../types/verbs';

/** Verbs in a round. */
export const ROUND_LENGTH = 10;

/** Seconds to type both forms of a verb (Vadym: short, so there is little time to look the answer up). The same as `irregular_seconds()` in the database. */
export const VERB_SECONDS = 15;

/** sessionStorage key of the verbs the tab dealt lately (`src/utils/recentPicks.ts`). */
export const RECENT_KEY = 'irregular-verbs:recent';

/** sessionStorage key of the picked second language (the account keeps it under `irregularLanguage`). */
export const LANGUAGE_KEY = 'irregular-verbs:language';

export const initialRound: RoundState = {
  phase: 'intro',
  total: ROUND_LENGTH,
  item: null,
  typedPast: '',
  typedParticiple: '',
  deadline: null,
  checking: false,
  reply: null,
  empty: false,
  notEnglish: false,
  answered: [],
  ended: false,
};

/** Longest form kept: more than any verb's forms, so pasting a page doesn't slow the check. */
const MAX_TYPED = 40;

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading' };
    case 'loaded':
      return { ...initialRound, phase: 'playing', total: action.start.total, item: action.start.item, deadline: action.now + VERB_SECONDS * 1000 };
    case 'type':
      if (state.reply || state.checking || !state.item) return state;
      return action.field === 'past'
        ? { ...state, typedPast: action.text.slice(0, MAX_TYPED), empty: false, notEnglish: false }
        : { ...state, typedParticiple: action.text.slice(0, MAX_TYPED), empty: false, notEnglish: false };
    case 'empty':
      return { ...state, empty: true, notEnglish: false };
    case 'notEnglish':
      return { ...state, empty: false, notEnglish: true };
    case 'checking':
      return { ...state, checking: true, empty: false, notEnglish: false };
    case 'failed':
      return { ...state, checking: false, deadline: null, phase: 'failed' };
    case 'replied': {
      if (state.phase !== 'playing' || state.reply || !state.item) return { ...state, checking: false };
      const { reply } = action;
      const { item } = state;
      const answered = [
        ...state.answered,
        {
          base: item.base,
          meaning: item.meaning,
          translation: item.translation,
          past: reply.past,
          participle: reply.participle,
          typedPast: state.typedPast,
          typedParticiple: state.typedParticiple,
          pastRight: reply.pastRight,
          participleRight: reply.participleRight,
          mark: reply.mark,
        },
      ];
      // The clock stops where it was (the deadline stays, so the bar shows the time that was left).
      return { ...state, checking: false, empty: false, notEnglish: false, reply, answered };
    }
    case 'advancing':
      return state.reply && !state.reply.over ? { ...state, item: null, reply: null, deadline: null, typedPast: '', typedParticiple: '', empty: false, notEnglish: false } : state;
    case 'shown':
      return state.phase === 'playing' && !state.item ? { ...state, item: action.item, deadline: action.now + VERB_SECONDS * 1000 } : state;
    case 'finish':
      return state.reply?.over ? { ...state, phase: 'finished' } : state;
    case 'ended':
      return { ...state, phase: 'finished', checking: false, deadline: null, ended: true };
  }
};
