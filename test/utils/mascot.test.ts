import { CHEER_LINES, cheerLine, cheerMood, goodShare } from '../../src/utils/mascot';

describe('mascot', () => {
  it('cheers after a good round and encourages after a weak one', () => {
    expect(cheerMood(true)).toBe('happy');
    expect(cheerMood(false)).toBe('encourage');
  });

  it('calls a round good from 70% right, and never an empty one', () => {
    expect(goodShare(7, 10)).toBe(true);
    expect(goodShare(6, 10)).toBe(false);
    expect(goodShare(0, 0)).toBe(false);
    expect(goodShare(1, 2, 0.5)).toBe(true);
  });

  it('picks a line by the score, the same every time, for any number', () => {
    expect(cheerLine('happy', 0)).toBe('mascot.happy.1');
    expect(cheerLine('happy', 5)).toBe('mascot.happy.2');
    expect(cheerLine('encourage', -3.7)).toBe('mascot.encourage.4');
    expect(cheerLine('encourage', 3)).toBe(cheerLine('encourage', 3));
    expect(CHEER_LINES.happy).toHaveLength(4);
  });
});
