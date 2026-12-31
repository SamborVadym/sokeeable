import items from '../../../../src/games/tense-detective/data/items.json';
import type { BankItem } from '../../../../src/games/tense-detective/types/tense';
import { localMeaning, localReply, localRound, localStart } from '../../../../src/games/tense-detective/utils/local';

const bank = items as BankItem[];
const zero = () => 0;

describe('a round in the browser', () => {
  it('deals ten situations of the lesson, fresh ones first, and checks the meaning and the sentence', () => {
    const lessonTwo = bank.filter((item) => item.lesson === 2);
    const recent = lessonTwo.slice(0, 25).map(({ sentence }) => sentence);
    const round = localRound(bank, 2, recent, zero);
    expect(round.items).toHaveLength(10);
    expect(round.items.every((item) => item.lesson === 2)).toBe(true);
    // The five not dealt lately come first.
    expect(round.items.slice(0, 5).every((item) => !recent.includes(item.sentence))).toBe(true);

    const start = localStart(round);
    expect(start).toEqual(expect.objectContaining({ run: 'local', lesson: 2, total: 10 }));
    const first = round.items[0] as BankItem;
    expect(start.item).toEqual(expect.objectContaining({ pos: 1, lesson: 2, situation: first.situation, meaning: true }));
    expect([...start.item.options].sort()).toEqual([first.sentence, first.wrong].sort());

    // The wrong meaning, then the right sentence: half.
    expect(localMeaning(round, first.wrongTense)).toEqual({ correct: false, tense: first.tense });
    const half = localReply(round, first.sentence);
    expect(half).toEqual(expect.objectContaining({ correct: true, mark: 'h', right: 0, over: false, counted: false, points: 0, answer: first.sentence }));
    expect(half.next?.pos).toBe(2);

    // The right meaning and the right sentence: solved; the wrong sentence: wrong.
    const second = round.items[1] as BankItem;
    expect(localMeaning(round, second.tense).correct).toBe(true);
    expect(localReply(round, second.sentence)).toEqual(expect.objectContaining({ mark: 'r', right: 1 }));
    let last = localReply(round, (round.items[2] as BankItem).wrong);
    expect(last.mark).toBe('w');
    for (let pos = 3; pos < 10; pos += 1) last = localReply(round, (round.items[pos] as BankItem).sentence);
    expect(last).toEqual(expect.objectContaining({ over: true, next: null }));
  });

  it('mixes every lesson and asks no meaning in the mixed round', () => {
    const round = localRound(bank, 0, [], zero);
    expect(localStart(round).item.meaning).toBe(false);
    const first = round.items[0] as BankItem;
    expect(localReply(round, first.sentence).mark).toBe('r');
  });

  it('ends early when the lesson has fewer situations than a round', () => {
    const round = localRound(bank.slice(0, 1), 1, [], zero);
    expect(localReply(round, (round.items[0] as BankItem).sentence)).toEqual(expect.objectContaining({ over: true, next: null }));
  });
});
