import type { DiceRound, Feedback, Finish, Path, Tile, WordReply } from '../types/dice';
import { isPath, MAX_LETTERS, MIN_LETTERS, pointsFor, wordOf } from './grid';

/** `ended`: left with End game before the time was over. `finishing`: the time is over and the board's words are on their way. */
type DicePhase = 'intro' | 'loading' | 'playing' | 'finishing' | 'done' | 'ended' | 'failed';

export type DiceState = {
  phase: DicePhase;
  tiles: readonly Tile[];
  /** The words found, newest first. */
  found: readonly string[];
  score: number;
  /** When the time is over, in the browser's clock. */
  deadline: number | null;
  /** Words sent and not answered yet. */
  waiting: number;
  feedback: Feedback | null;
  finish: Finish | null;
};

export type DiceAction =
  | { type: 'loading' }
  | { type: 'loaded'; round: DiceRound; now: number }
  | { type: 'sent' }
  | { type: 'replied'; reply: WordReply | null }
  | { type: 'timeUp' }
  | { type: 'finished'; finish: Finish | null }
  | { type: 'failed' }
  | { type: 'end' }
  | { type: 'endedWith'; finish: Finish | null }
  | { type: 'reset' };

export const initialDiceState: DiceState = {
  phase: 'intro',
  tiles: [],
  found: [],
  score: 0,
  deadline: null,
  waiting: 0,
  feedback: null,
  finish: null,
};

let feedbackId = 0;
const feedbackOf = (reply: WordReply): Feedback => {
  feedbackId += 1;
  return reply.ok ? { id: feedbackId, word: reply.word, ok: true, points: reply.points } : { id: feedbackId, word: reply.word, ok: false, reason: reply.reason };
};

export const reduceDice = (state: DiceState, action: DiceAction): DiceState => {
  switch (action.type) {
    case 'loading':
      return { ...initialDiceState, phase: 'loading' };
    case 'loaded':
      return {
        ...initialDiceState,
        phase: 'playing',
        tiles: action.round.tiles,
        found: [...action.round.found].reverse(),
        score: action.round.score,
        deadline: action.now + action.round.secondsLeft * 1000,
      };
    case 'sent':
      return state.phase === 'playing' ? { ...state, waiting: state.waiting + 1 } : state;
    case 'replied': {
      const waiting = Math.max(0, state.waiting - 1);
      if (!action.reply) return { ...state, waiting };
      const { reply } = action;
      const found = reply.ok && !state.found.includes(reply.word) ? [reply.word, ...state.found] : state.found;
      return { ...state, waiting, found, score: reply.ok ? reply.score : state.score, feedback: feedbackOf(reply) };
    }
    case 'timeUp':
      return state.phase === 'playing' ? { ...state, phase: 'finishing' } : state;
    case 'finished':
      if (state.phase !== 'finishing') return state;
      return action.finish ? { ...state, phase: 'done', finish: action.finish, score: action.finish.score } : { ...state, phase: 'failed' };
    case 'failed':
      return { ...state, phase: 'failed' };
    case 'end':
      return state.phase === 'playing' || state.phase === 'failed' ? { ...state, phase: 'ended', finish: null } : state;
    case 'endedWith':
      // The words found before leaving (null when they couldn't be read: the ended screen shows the score alone).
      return state.phase === 'ended' ? { ...state, finish: action.finish, score: action.finish?.score ?? state.score } : state;
    case 'reset':
      return initialDiceState;
    default:
      return state;
  }
};

/** Seconds left on the clock (never below 0). */
export const secondsLeft = (state: DiceState, now: number): number => (state.deadline === null ? 0 : Math.max(0, Math.ceil((state.deadline - now) / 1000)));

/** "2:05". */
export const formatClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** A board played in the browser (no server): its tiles and the bundled dictionary. */
export type LocalRound = { tiles: readonly Tile[]; dictionary: ReadonlySet<string> };

/** The browser's answer to a word, by the same rules as the database's `submit_dice_word` (no time or pace check). */
export const localReply = (round: LocalRound, found: readonly string[], score: number, path: Path): WordReply => {
  const word = isPath(path) ? wordOf(round.tiles, path) : '';
  if (!word) return { ok: false, word, reason: 'path' };
  if (word.length < MIN_LETTERS) return { ok: false, word, reason: 'short' };
  if (word.length > MAX_LETTERS) return { ok: false, word, reason: 'long' };
  if (found.includes(word)) return { ok: false, word, reason: 'found' };
  if (!round.dictionary.has(word)) return { ok: false, word, reason: 'unknown' };
  const points = pointsFor(word);
  return { ok: true, word, points, score: score + points };
};

/** The end of a board played in the browser: like `finish_dice_run`, without translations, and it never counts. */
export const localFinish = (found: readonly string[], score: number): Finish => ({
  score,
  words: [...found].reverse().map((word) => ({ word, uk: null })),
  counted: false,
  best: null,
});
