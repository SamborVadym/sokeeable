import data from '../../../../src/games/verb-shuffle/data/puzzles.json';
import type { Bank } from '../../../../src/games/verb-shuffle/types/verbs';
import { currentId, localReply, localRound, localStart } from '../../../../src/games/verb-shuffle/utils/local';

const bank = data as Bank;

describe('a round in the browser', () => {
  it('deals five puzzles of the mode, fresh ones first, and checks them like the server; it never counts', () => {
    const round = localRound(bank, 'hard', ['hard-read'], () => 0);
    expect(round.puzzles).toHaveLength(5);
    expect(round.puzzles.every(({ mode }) => mode === 'hard')).toBe(true);
    expect(round.puzzles.map(({ id }) => id)).not.toContain('hard-read');
    const start = localStart(round);
    expect(start).toMatchObject({ run: 'local', mode: 'hard', total: 5 });
    expect(start.puzzle.forms).toHaveLength(4);
    expect(currentId(round)).toBe(round.puzzles[0]?.id);
    let reply = localReply(round, round.puzzles[0]?.sentences.map(({ answer }) => answer) ?? []);
    expect(reply.results.every(({ correct, tense, whyEn }) => correct && tense && whyEn)).toBe(true);
    expect(reply).toMatchObject({ right: 3, over: false, counted: false, points: 0 });
    expect(reply.next?.pos).toBe(2);
    for (let i = 1; i < 5; i += 1) reply = localReply(round, ['x', 'y', 'z']);
    expect(reply).toMatchObject({ right: 3, over: true, next: null });
  });
});
