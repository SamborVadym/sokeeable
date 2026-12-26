import { classTopic, duelSignal, userTopic } from '../../src/utils/live';

describe('live topics and signals', () => {
  it('names the topics', () => {
    expect(userTopic('u1')).toBe('user:u1');
    expect(classTopic('c1', false)).toBe('class:c1');
    expect(classTopic('c1', true)).toBe('class:c1:teacher');
  });

  it('reads a duel signal and nothing else', () => {
    expect(duelSignal({ event: 'duel', payload: { game: 'word-dice', id: 'd1' } })).toEqual({ game: 'word-dice', id: 'd1' });
    expect(duelSignal({ event: 'class', payload: { game: 'word-dice', id: 'd1' } })).toBeNull();
    expect(duelSignal({ event: 'duel', payload: { game: 'chess', id: 'd1' } })).toBeNull();
    expect(duelSignal({ event: 'duel', payload: { game: 'word-builder', id: '' } })).toBeNull();
    expect(duelSignal({ event: 'duel', payload: { game: 'word-builder' } })).toBeNull();
  });
});
