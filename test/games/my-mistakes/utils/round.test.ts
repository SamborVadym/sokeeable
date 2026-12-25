import type { MistakeItem, MistakeReply, RoundState } from '../../../../src/games/my-mistakes/types/mistakes';
import { initialRound, reduceRound } from '../../../../src/games/my-mistakes/utils/round';

const ORDER: MistakeItem = { pos: 1, game: 'sentence-builder', kind: 'order', level: 'A1', tiles: ['she', 'here'], ending: '.', translationUk: 'Вона тут.' };
const CHOICE: MistakeItem = { pos: 1, game: 'grammar-quiz', kind: 'choice', level: 'A1', prompt: 'P', options: ['a', 'b'] };
const LISTEN: MistakeItem = { pos: 1, game: 'listen-and-type', kind: 'listen', level: '1', text: 'apple', sentence: false, meaning: 'A fruit.', uk: 'яблуко' };
const playing = (item: MistakeItem, autoClue = false): RoundState =>
  reduceRound(initialRound, { type: 'loaded', start: { run: 'r', total: 2, item, left: 2 }, autoClue });
const REPLY: MistakeReply = { correct: true, mark: 'r', reveal: { kind: 'order', words: ['she', 'here'], ending: '.', translationUk: 'Вона тут.' }, right: 1, over: false, next: null, counted: false, points: 0, left: null };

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

  it('types and opens the clue only on an open listen; with no voice every listen opens its clue by itself', () => {
    expect(reduceRound(playing(CHOICE), { type: 'type', text: 'x' }).typed).toBe('');
    expect(reduceRound(playing(CHOICE, true), { type: 'clue' }).clue).toBe(false);
    let state = playing(LISTEN);
    expect(state.clue).toBe(false);
    state = reduceRound(reduceRound(state, { type: 'type', text: 'x'.repeat(250) }), { type: 'clue' });
    expect(state).toMatchObject({ typed: 'x'.repeat(200), clue: true });
    state = reduceRound(state, { type: 'type', text: 'aple' });
    const next: MistakeItem = { ...LISTEN, pos: 2, text: 'pear' };
    const answered = reduceRound(state, { type: 'replied', reply: { ...REPLY, correct: false, mark: 'w', next } });
    expect(answered.answered[0]).toMatchObject({ given: 'aple', mark: 'w' });
    expect(reduceRound(answered, { type: 'type', text: 'more' }).typed).toBe('aple');
    expect(reduceRound(answered, { type: 'next' })).toMatchObject({ typed: '', clue: false, item: next });
    const noVoice = playing(LISTEN, true);
    expect(noVoice.clue).toBe(true);
    const again = reduceRound(noVoice, { type: 'replied', reply: { ...REPLY, next } });
    expect(reduceRound(again, { type: 'next' }).clue).toBe(true);
  });
});
