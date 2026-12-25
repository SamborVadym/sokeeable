import { createRandom, shuffle } from '../../../utils/seededRandom';
import type { PresentedTrap, TopicScore, Trap, TrapQuestion, TrapReveal, TrapsAction, TrapsState, TrapsSummary, TrapTopic } from '../types/traps';

export const TRAP_COUNT = 10;

export const TRAP_TOPICS: readonly TrapTopic[] = ['false-friend', 'calque', 'preposition', 'confused-pair', 'grammar'];

export const initialTrapsState: TrapsState = { phase: 'intro', seed: 0, traps: [], step: 0, picks: [], reveals: [], streak: 0, best: 0, failed: false, ended: false };

export const isFinished = (state: TrapsState): boolean => state.phase === 'playing' && state.step >= state.traps.length;

/** Picked, and waiting for the answer to be checked. */
export const isChecking = (state: TrapsState): boolean => state.picks.length > state.step && state.reveals.length <= state.step;

export const reduceTraps = (state: TrapsState, action: TrapsAction): TrapsState => {
  switch (action.type) {
    case 'loading':
      // The streak carries over into the next round (End game stopped the run, so it starts again).
      return { ...state, phase: 'loading', traps: [], step: 0, picks: [], reveals: [], failed: false, streak: state.ended ? 0 : state.streak, ended: false };
    case 'restart':
      return initialTrapsState;
    case 'loaded':
      return { ...state, phase: 'playing', seed: action.seed, traps: action.traps, step: 0, picks: [], reveals: [], failed: false };
    case 'pick':
      // One answer per trap: it can't be changed once picked.
      return state.phase !== 'playing' || state.picks.length > state.step || isFinished(state)
        ? state
        : { ...state, picks: [...state.picks, action.index], failed: false };
    case 'revealed':
      return isChecking(state) ? { ...state, reveals: [...state.reveals, action.reveal], streak: action.reveal.streak, best: action.reveal.best } : state;
    case 'failed':
      return isChecking(state) ? { ...state, picks: state.picks.slice(0, state.step), failed: true } : state;
    case 'next':
      return state.reveals.length <= state.step || isFinished(state) ? state : { ...state, step: state.step + 1 };
    case 'end': {
      // End game: the round keeps only the traps answered, so it is finished and its end screen shows them.
      if (state.phase !== 'playing' || isFinished(state)) return state;
      const answered = state.reveals.length;
      return { ...state, traps: state.traps.slice(0, answered), picks: state.picks.slice(0, answered), step: answered, failed: false, ended: true };
    }
  }
};

/** The trap with its options in this round's order (each trap has its own stream of the seed), and its reveal if any. */
export const presentTrap = (trap: TrapQuestion, seed: number, index: number, reveal: TrapReveal | null = null): PresentedTrap => {
  const options = shuffle([...trap.options], createRandom((seed + Math.imul(index + 1, 0x9e3779b1)) >>> 0));
  return { trap, options, correct: reveal ? options.indexOf(reveal.answer) : null, reveal };
};

/** Checks an answer to a bundled trap in the browser (offline play, which counts nowhere). */
export const revealLocally = (trap: Trap, answer: string, streak: number, best: number): TrapReveal => {
  const right = trap.options[trap.correctIndex] as string;
  const next = answer === right ? streak + 1 : 0;
  return { answer: right, explanationUk: trap.explanationUk, explanationEn: trap.explanationEn, example: trap.example, streak: next, best: Math.max(best, next) };
};

/** The explanation to show and its language: the English one when wanted and there is one, else the Ukrainian one. */
export const explanationOf = ({ explanationUk, explanationEn }: TrapReveal, inEnglish: boolean): { lang: 'en' | 'uk'; text: string } =>
  inEnglish && explanationEn !== null ? { lang: 'en', text: explanationEn } : { lang: 'uk', text: explanationUk };

/** The score, the topics and the traps answered wrongly, for a finished round. */
export const summarizeTraps = (state: TrapsState): TrapsSummary => {
  const topics = new Map<TrapTopic, TopicScore>();
  const missed: TrapsSummary['missed'][number][] = [];
  let score = 0;
  state.traps.forEach((trap, index) => {
    const presented = presentTrap(trap, state.seed, index, state.reveals[index] ?? null);
    const picked = state.picks[index];
    const right = picked !== undefined && picked === presented.correct;
    if (right) score += 1;
    else if (picked !== undefined) missed.push({ presented, picked });
    const topic = topics.get(trap.topic) ?? { topic: trap.topic, correct: 0, total: 0 };
    topics.set(trap.topic, { topic: trap.topic, correct: topic.correct + (right ? 1 : 0), total: topic.total + 1 });
  });
  return {
    score,
    total: state.traps.length,
    topics: TRAP_TOPICS.flatMap((topic) => topics.get(topic) ?? []),
    missed,
    streak: state.streak,
    best: state.best,
    ended: state.ended,
  };
};
