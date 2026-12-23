import type { BankItem } from '../../../../src/games/listen-and-type/types/listen';
import { localReply, localRound, localStart, markOf } from '../../../../src/games/listen-and-type/utils/local';

const bank: BankItem[] = Array.from({ length: 12 }, (_, index) => ({
  text: `word${String.fromCharCode(97 + index)}`,
  kind: 'word',
  tier: 1,
  meaning: 'A word.',
  uk: 'слово',
}));
bank.push({ text: 'colour', kind: 'word', tier: 1, meaning: 'A colour.', uk: 'колір', accept: ['color'] });
bank.push({ text: 'A sentence.', kind: 'sentence', tier: 1 });
bank.push({ text: 'hard', kind: 'word', tier: 3, meaning: 'Not easy.', uk: 'важкий' });

describe('a round in the browser', () => {
  it('deals ten items of the kind and tier, the ones the tab hasn’t had first', () => {
    const round = localRound(bank, 'word', 1, ['worda', 'wordb'], () => 0);
    expect(round.items).toHaveLength(10);
    expect(round.items.every((item) => item.kind === 'word' && item.tier === 1)).toBe(true);
    expect(round.items.map(({ text }) => text)).not.toContain('worda');
    expect(localStart(round)).toEqual({ run: 'local', kind: 'word', total: 10, item: { pos: 1, text: round.items[0]?.text, meaning: 'A word.', uk: 'слово' } });
  });

  it('checks answers as the server does, and never counts', () => {
    const round = { kind: 'word' as const, items: [bank[12] as BankItem, bank[0] as BankItem], marks: [] };
    const first = localReply(round, 'Color', true);
    expect(first).toMatchObject({ correct: true, mark: 'c', accept: ['color'], right: 1, clean: 0, over: false, next: { pos: 2, text: 'worda' } });
    const second = localReply(round, 'nope', false);
    expect(second).toMatchObject({ correct: false, mark: 'w', over: true, next: null, counted: false, points: 0 });
    const sentence = { kind: 'sentence' as const, items: [bank[13] as BankItem], marks: [] };
    expect(localReply(sentence, 'a sentence', false)).toMatchObject({ mark: 'r', meaning: null, uk: null, accept: [] });
  });

  it('marks an answer', () => {
    expect([markOf(false, true), markOf(true, true), markOf(true, false)]).toEqual(['w', 'c', 'r']);
  });
});
