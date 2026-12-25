import { shuffle } from '../../../utils/seededRandom';
import type { LocalPicture, NamedPicture, Picture, RoundAction, RoundState, TapReply } from '../types/picture';

/** Pictures in a round. */
export const ROUND_LENGTH = 10;

export const initialRound: RoundState = { phase: 'intro', pictures: [], step: 0, wrong: [], named: [], checking: false, failed: false, ended: false };

/** The current picture has been named (its right word was tapped). */
export const isNamed = (state: RoundState): boolean => state.named.length > state.step;

/** Pictures named on the first try so far. */
export const starsOf = (named: readonly NamedPicture[]): number => named.filter(({ firstTry }) => firstTry).length;

export const reduceRound = (state: RoundState, action: RoundAction): RoundState => {
  switch (action.type) {
    case 'loading':
      return { ...initialRound, phase: 'loading' };
    case 'loaded':
      return { ...initialRound, phase: 'playing', pictures: action.pictures };
    case 'checking':
      return { ...state, checking: true, failed: false };
    case 'failed':
      return { ...state, checking: false, failed: true };
    case 'replied': {
      const picture = state.pictures[state.step];
      if (state.phase !== 'playing' || !picture || isNamed(state)) return { ...state, checking: false };
      if (!action.reply.correct) return { ...state, checking: false, wrong: [...state.wrong, action.option] };
      const { word, uk, firstTry } = action.reply;
      return { ...state, checking: false, named: [...state.named, { emoji: picture.emoji, word, uk, firstTry }] };
    }
    case 'end':
      // End game: the round is over with the pictures named so far, and it doesn't count.
      return state.phase === 'playing' ? { ...state, phase: 'finished', wrong: [], checking: false, failed: false, ended: true } : state;
    case 'next':
      if (!isNamed(state)) return state;
      if (state.step + 1 >= state.pictures.length) return { ...state, phase: 'finished', wrong: [] };
      return { ...state, step: state.step + 1, wrong: [] };
  }
};

/**
 * A round from the bundled set: ten random pictures, each shown with two other words from its own group. The set is too
 * small for one group to fill a round, so it always mixes all of them. The answers stay in the browser.
 */
export const localRound = (bank: readonly LocalPicture[], random: () => number): { pictures: Picture[]; answers: LocalPicture[] } => {
  const answers = shuffle(bank, random).slice(0, ROUND_LENGTH);
  const pictures = answers.map((answer, index) => {
    const others = shuffle(
      bank.filter(({ category, word }) => category === answer.category && word !== answer.word),
      random,
    ).slice(0, 2);
    return { id: index + 1, emoji: answer.emoji, options: shuffle([answer.word, ...others.map(({ word }) => word)], random) };
  });
  return { pictures, answers };
};

/** Checks a tap in the browser, as the server would: a wrong word gives nothing away. */
export const checkLocally = (answer: LocalPicture, option: string, firstTry: boolean): TapReply =>
  option === answer.word ? { correct: true, word: answer.word, uk: answer.uk, firstTry } : { correct: false };
