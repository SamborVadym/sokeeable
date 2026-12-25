import items from '../../../../src/games/phrasal-verbs/data/items.json';
import type { BankItem } from '../../../../src/games/phrasal-verbs/types/phrasal';
import { localReply, localRound, localStart } from '../../../../src/games/phrasal-verbs/utils/local';

const bank = items as BankItem[];

describe('a round in the browser', () => {
  it('deals ten sentences of the tier, fresh ones first, with the answer among four options', () => {
    const tier2 = bank.filter((item) => item.tier === 2);
    const recent = tier2.slice(0, 5).map(({ sentence }) => sentence);
    const round = localRound(bank, 2, recent, () => 0.5);
    expect(round.items).toHaveLength(10);
    expect(round.items.every((item) => item.tier === 2 && !recent.includes(item.sentence))).toBe(true);
    const start = localStart(round);
    expect(start).toMatchObject({ run: 'local', total: 10, item: { pos: 1, sentence: round.items[0]?.sentence } });
    expect([...start.item.options].sort()).toEqual([round.items[0]?.answer, ...(round.items[0]?.wrong ?? [])].sort());
  });

  it('checks each pick and ends after the tenth, counting nowhere', () => {
    const round = localRound(bank, 1, [], () => 0.3);
    const first = localReply(round, round.items[0]?.answer ?? '');
    expect(first).toMatchObject({ correct: true, right: 1, over: false, counted: false, points: 0, next: { pos: 2 } });
    const second = localReply(round, 'nonsense');
    expect(second).toMatchObject({ correct: false, right: 1, answer: round.items[1]?.answer });
    let last = second;
    for (let i = 2; i < 10; i += 1) last = localReply(round, round.items[i]?.answer ?? '');
    expect(last).toMatchObject({ over: true, next: null, right: 9 });
  });
});
