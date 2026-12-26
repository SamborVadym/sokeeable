import { classTopic, duelSignal, userTopic, waitsForOther } from '../../src/utils/live';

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

describe('waitsForOther', () => {
  it('waits once the viewer has played and the duel is not decided', () => {

    expect(waitsForOther(null)).toBe(false);
    expect(waitsForOther({ mine: null, status: 'open' })).toBe(false);
    expect(waitsForOther({ mine: { turn: 'ready' }, status: 'ready' })).toBe(false);
    expect(waitsForOther({ mine: { turn: 'done' }, status: 'open' })).toBe(true);
    expect(waitsForOther({ mine: { turn: 'done' }, status: 'ready' })).toBe(true);
    expect(waitsForOther({ mine: { turn: 'done' }, status: 'done' })).toBe(false);
    expect(waitsForOther({ mine: { turn: 'done' }, status: 'expired' })).toBe(false);
  });
});
