import { countUpValue, easeOut, motionAllowed } from '../../src/utils/motion';

const withQuery = (reduce: boolean) => ({ matchMedia: (() => ({ matches: reduce })) as unknown as Window['matchMedia'] });

describe('motion', () => {
  it('moves only where reduced motion can be asked and wasn’t', () => {
    expect(motionAllowed(withQuery(false))).toBe(true);
    expect(motionAllowed(withQuery(true))).toBe(false);
    expect(motionAllowed(undefined)).toBe(false);
    // jsdom has no matchMedia: tests see the final numbers at once.
    expect(motionAllowed()).toBe(false);
  });

  it('eases out between 0 and 1', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(2)).toBe(1);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });

  it('counts up in whole numbers and ends on the target', () => {
    expect(countUpValue(40, 0, 900)).toBe(0);
    expect(countUpValue(40, 450, 900)).toBe(35);
    expect(countUpValue(40, 900, 900)).toBe(40);
    expect(countUpValue(40, 5000, 900)).toBe(40);
  });
});
