import type { MistakeItem, MistakeReply, RoundState } from '../../../../src/games/my-mistakes/types/mistakes';
import { initialRound, reduceRound } from '../../../../src/games/my-mistakes/utils/round';

const ORDER: MistakeItem = { pos: 1, game: 'sentence-builder', kind: 'order', level: 'A1', tiles: ['she', 'here'], ending: '.', translationUk: 'Вона тут.' };
const CHOICE: MistakeItem = { pos: 1, game: 'grammar-quiz', kind: 'choice', level: 'A1', prompt: 'P', options: ['a', 'b'] };
const playing = (item: MistakeItem): RoundState => reduceRound(initialRound, { type: 'loaded', start: { run: 'r', total: 2, item, left: 2 } });
const REPLY: MistakeReply = { correct: true, reveal: { kind: 'order', words: ['she', 'here'], ending: '.', translationUk: 'Вона тут.' }, right: 1, over: false, next: null, counted: false, points: 0, left: null };

describe('a My mistakes round', () => {
  it('places, takes back and clears tiles only while the sentence is open', () => {
    let state = playing(ORDER);
    state = reduceRound(state, { type: 'place', tile: 1 });
    expect(reduceRound(state, { type: 'place', tile: 1 }).placed).toEqual([1]);
    expect(reduceRound(state, { type: 'place', tile: 5 }).placed).toEqual([1]);
    expect(reduceRound(state, { type: 'pick', option: 'a' }).picked).toBeNull();
    const checking = reduceRound(state, { type: 'checking' });
    expect(reduceRound(checking, { type: 'clear' }).placed).toEqual([1]);
    expect(reduceRound(checking, { type: 'remove', position: 0 }).placed).toEqual([1]);
  });

  it('ignores a reply that comes late, and Next before an answer; a reply without a next one ends the round', () => {
    expect(reduceRound(initialRound, { type: 'replied', reply: REPLY })).toMatchObject({ phase: 'intro', answered: [] });
    const choice = playing(CHOICE);
    expect(reduceRound(choice, { type: 'next' })).toBe(choice);
    const answered = reduceRound(reduceRound(choice, { type: 'pick', option: 'b' }), { type: 'replied', reply: REPLY });
    expect(answered.answered[0]?.given).toBe('b');
    expect(reduceRound(answered, { type: 'replied', reply: REPLY }).answered).toHaveLength(1);
    expect(reduceRound(answered, { type: 'next' }).phase).toBe('finished');
  });
});
