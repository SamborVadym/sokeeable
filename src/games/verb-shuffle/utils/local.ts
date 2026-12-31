import { freshFirst } from '../../../utils/recentPicks';
import { shuffle } from '../../../utils/seededRandom';
import type { Bank, BankPuzzle, Mode, Puzzle, PuzzleReply, Use, VerbStart } from '../types/verbs';
import { ROUND_LENGTH } from './round';

/** A round played in the browser (no server): its puzzles, with the answers, and the marks so far. It counts nowhere. */
export type LocalRound = { mode: Mode; puzzles: readonly BankPuzzle[]; uses: ReadonlyMap<string, Use>; done: number; right: number; random: () => number };

/** A puzzle as the player gets it: the forms (and Hard's extra one) in a mixed order, as `verb_puzzle_view` deals them. */
const viewOf = (round: LocalRound, puzzle: BankPuzzle, pos: number): Puzzle => ({
  pos,
  mode: puzzle.mode,
  verb: puzzle.verb,
  uk: puzzle.uk,
  sentences: puzzle.sentences.map(({ text }) => text),
  forms: shuffle([...puzzle.sentences.map(({ answer }) => answer), ...(puzzle.extra ? [puzzle.extra] : [])], round.random),
});

/** Five puzzles of the mode, the ones the tab hasn't dealt lately first, as the server deals them. */
export const localRound = (bank: Bank, mode: Mode, recent: readonly string[], random: () => number): LocalRound => {
  const pool = bank.puzzles.filter((puzzle) => puzzle.mode === mode);
  const byId = new Map(pool.map((puzzle) => [puzzle.id, puzzle]));
  const order = freshFirst(
    pool.map(({ id }) => id),
    recent,
    random,
  ).slice(0, ROUND_LENGTH);
  return { mode, puzzles: order.map((id) => byId.get(id) as BankPuzzle), uses: new Map(bank.uses.map((use) => [use.use, use])), done: 0, right: 0, random };
};

/** How a local round starts, as `start_verb_run` replies. */
export const localStart = (round: LocalRound): VerbStart => ({
  run: 'local',
  mode: round.mode,
  total: round.puzzles.length,
  puzzle: viewOf(round, round.puzzles[0] as BankPuzzle, 1),
});

/** The puzzle the round is on (for the tab's recent list). */
export const currentId = (round: LocalRound): string => (round.puzzles[round.done] as BankPuzzle).id;

/** Checks the current puzzle in the browser, as `answer_verb` does (a local round never counts). */
export const localReply = (round: LocalRound, forms: readonly string[]): PuzzleReply => {
  const puzzle = round.puzzles[round.done] as BankPuzzle;
  const results = puzzle.sentences.map((sentence, index) => {
    const use = round.uses.get(sentence.use);
    return {
      correct: forms[index] === sentence.answer,
      answer: sentence.answer,
      tense: use?.tense ?? '',
      whyEn: use?.whyEn ?? '',
      whyUk: use?.whyUk ?? '',
      clue: sentence.clue,
    };
  });
  round.right += results.filter(({ correct }) => correct).length;
  round.done += 1;
  const over = round.done >= round.puzzles.length;
  const next = round.puzzles[round.done];
  return { results, right: round.right, over, next: over || !next ? null : viewOf(round, next, round.done + 1), counted: false, points: 0 };
};
