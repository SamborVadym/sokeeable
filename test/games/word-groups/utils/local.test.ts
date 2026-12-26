import puzzles from '../../../../src/games/word-groups/data/puzzles.json';
import type { BankPuzzle } from '../../../../src/games/word-groups/types/groups';
import { groupsAt, guessKey, localGuess, localRound, localStart } from '../../../../src/games/word-groups/utils/local';

const bank = puzzles as BankPuzzle[];

describe('a round in the browser', () => {
  it('cuts a puzzle to its size: the first groups with their first words', () => {
    const puzzle = bank[0] as BankPuzzle;
    const easy = groupsAt(puzzle, 3);
    expect(easy).toHaveLength(3);
    expect(easy[0]?.words).toEqual(puzzle.groups[0]?.words.slice(0, 3));
    expect(groupsAt(puzzle, 4)[3]?.words).toHaveLength(4);
    expect(guessKey(['c', 'a', 'b'])).toBe('a|b|c');
  });

  it('deals a puzzle of the tier the tab hasn’t had lately, with its words mixed', () => {
    const tierOne = bank.filter((puzzle) => puzzle.tier === 1);
    const round = localRound(bank, 1, 4, [tierOne[0]?.id ?? ''], () => 0);
    expect(round.puzzle).not.toBe(tierOne[0]?.id);
    expect(tierOne.map(({ id }) => id)).toContain(round.puzzle);
    const start = localStart(round);
    expect(start).toMatchObject({ run: 'local', size: 4, tries: 4 });
    expect([...start.words].sort()).toEqual(round.groups.flatMap(({ words }) => words).sort());
  });

  it('checks guesses: right, one away, wrong, tried before, and the end with the groups not found', () => {
    const round = localRound(bank, 2, 3, [], () => 0.5);
    const [a, b, c] = round.groups.map(({ words }) => [...words]) as [string[], string[], string[]];
    expect(localGuess(round, a)).toMatchObject({ verdict: 'right', tries: 4, over: false, group: round.groups[0] });
    expect(localGuess(round, [b[0], b[1], c[0]] as string[])).toMatchObject({ verdict: 'near', tries: 3 });
    expect(localGuess(round, [c[0], b[1], b[0]] as string[])).toMatchObject({ verdict: 'repeat', tries: 3 });
    expect(localGuess(round, [b[2], c[1], c[2]] as string[])).toMatchObject({ verdict: 'near', tries: 2 });
    const solved = localRound(bank, 2, 3, [], () => 0.5);
    solved.groups.forEach(({ words }) => localGuess(solved, words));
    expect(solved.found).toHaveLength(3);
    expect(localGuess(round, [b[0], b[2], c[1]] as string[])).toMatchObject({ verdict: 'near', tries: 1 });
    expect(localGuess(round, [b[1], b[2], c[1]] as string[])).toMatchObject({ verdict: 'near', tries: 0, over: true, rest: [round.groups[1], round.groups[2]], counted: false });
  });

  it('calls a guess with no group close wrong', () => {
    const round = localRound(bank, 3, 4, [], () => 0);
    const [a, b, c, d] = round.groups.map(({ words }) => [...words]) as [string[], string[], string[], string[]];
    expect(localGuess(round, [a[0], b[0], c[0], d[0]] as string[])).toMatchObject({ verdict: 'wrong', tries: 3 });
  });
});
