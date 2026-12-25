import { freshFirst } from '../../../utils/recentPicks';
import { shuffle } from '../../../utils/seededRandom';
import type { BankPuzzle, FoundGroup, GroupSize, GroupsStart, GuessReply, Tier } from '../types/groups';
import { TRIES } from './round';

/** A round played in the browser (no server): its groups with their words, what was found and guessed. It counts nowhere. */
export type LocalRound = { puzzle: string; groups: readonly FoundGroup[]; found: number[]; guesses: string[]; tries: number; words: readonly string[] };

/** The puzzle at a size: 4 groups of 4, or its first 3 groups with their first 3 words (as `group_puzzle_groups` cuts it). */
export const groupsAt = (puzzle: BankPuzzle, size: GroupSize): FoundGroup[] =>
  puzzle.groups.slice(0, size).map(({ title, uk, words }) => ({ title, uk, words: words.slice(0, size) }));

/** A guess written the same way whatever order its words were picked in. */
export const guessKey = (words: readonly string[]): string => [...words].sort().join('|');

/** A puzzle of the tier, one the tab hasn't dealt lately first, as the server deals them. */
export const localRound = (bank: readonly BankPuzzle[], tier: Tier, size: GroupSize, recent: readonly string[], random: () => number): LocalRound => {
  const pool = bank.filter((puzzle) => puzzle.tier === tier);
  const [id] = freshFirst(
    pool.map((puzzle) => puzzle.id),
    recent,
    random,
  );
  const puzzle = pool.find((item) => item.id === id) as BankPuzzle;
  const groups = groupsAt(puzzle, size);
  return { puzzle: puzzle.id, groups, found: [], guesses: [], tries: TRIES, words: shuffle(groups.flatMap(({ words }) => words), random) };
};

export const localStart = (round: LocalRound): GroupsStart => ({ run: 'local', size: round.groups.length as GroupSize, words: round.words, tries: round.tries });

/** Checks a guess in the browser, as `guess_group` does (a local round never counts). */
export const localGuess = (round: LocalRound, picked: readonly string[]): GuessReply => {
  const key = guessKey(picked);
  const open = round.groups.map((group, index) => ({ group, index })).filter(({ index }) => !round.found.includes(index));
  const hit = open.find(({ group }) => guessKey(group.words) === key);
  const nearest = Math.max(0, ...open.map(({ group }) => group.words.filter((word) => picked.includes(word)).length));
  let verdict: GuessReply['verdict'];
  if (hit) {
    verdict = 'right';
    round.found.push(hit.index);
  } else if (round.guesses.includes(key)) {
    verdict = 'repeat';
  } else {
    verdict = nearest === round.groups.length - 1 ? 'near' : 'wrong';
    round.guesses.push(key);
    round.tries -= 1;
  }
  const over = round.found.length === round.groups.length || round.tries === 0;
  return {
    verdict,
    group: hit ? hit.group : null,
    tries: round.tries,
    over,
    rest: over ? round.groups.filter((_, index) => !round.found.includes(index)) : [],
    counted: false,
    points: 0,
  };
};
