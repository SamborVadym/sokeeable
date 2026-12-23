import type { ListenReply, RoundState } from '../../../../src/games/listen-and-type/types/listen';
import { initialRound, reduceRound } from '../../../../src/games/listen-and-type/utils/round';

const item = { pos: 1, text: 'apple', meaning: 'A fruit.', uk: 'яблуко' };
const reply: ListenReply = {
  correct: true,
  mark: 'r',
  text: 'apple',
  accept: [],
  meaning: 'A fruit.',
  uk: 'яблуко',
  right: 1,
  clean: 1,
  over: false,
  next: { ...item, pos: 2, text: 'pear' },
  counted: false,
  points: 0,
};
const playing: RoundState = reduceRound(initialRound, { type: 'loaded', start: { run: 'r', kind: 'word', total: 10, item }, clues: false });

describe('a round’s state', () => {
  it('ignores typing and clues once an item is answered, and a second reply', () => {
    const answered = reduceRound(reduceRound(playing, { type: 'type', text: 'apple' }), { type: 'replied', reply });
    expect(reduceRound(answered, { type: 'type', text: 'x' }).typed).toBe('apple');
    expect(reduceRound(answered, { type: 'clue' }).clue).toBe(false);
    expect(reduceRound(answered, { type: 'replied', reply }).answered).toHaveLength(1);
    expect(reduceRound({ ...playing, checking: true }, { type: 'type', text: 'x' }).typed).toBe('');
  });

  it('goes on only after an answer, and ends after the last', () => {
    expect(reduceRound(playing, { type: 'next' })).toBe(playing);
    const answered = reduceRound(playing, { type: 'replied', reply: { ...reply, over: true, next: null } });
    expect(reduceRound(answered, { type: 'next' }).phase).toBe('finished');
  });

  it('keeps the clues switch while loading the next round', () => {
    expect(reduceRound({ ...playing, clues: true }, { type: 'loading' })).toMatchObject({ phase: 'loading', clues: true });
  });
});
