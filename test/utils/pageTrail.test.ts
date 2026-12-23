import { isUnder, moveTrail, stepsBack, TRAIL_LENGTH } from '../../src/utils/pageTrail';

const entry = (key: string, page = `/${key}`) => ({ key, page });

describe('moveTrail', () => {
  it('puts a new page on top, keeping only the latest pages', () => {
    expect(moveTrail([], entry('a'), 'PUSH')).toEqual([entry('a')]);
    const full = Array.from({ length: TRAIL_LENGTH }, (_, n) => entry(`p${n}`));
    expect(moveTrail(full, entry('new'), 'PUSH')).toEqual([...full.slice(1), entry('new')]);
  });

  it('puts a replaced page in the top’s place', () => {
    expect(moveTrail([entry('a'), entry('b')], entry('c'), 'REPLACE')).toEqual([entry('a'), entry('c')]);
  });

  it('drops what was above a page reached with Back, and starts again from a page it does not know', () => {
    expect(moveTrail([entry('a'), entry('b'), entry('c')], entry('a'), 'POP')).toEqual([entry('a')]);
    expect(moveTrail([entry('a'), entry('b')], entry('z'), 'POP')).toEqual([entry('z')]);
  });

  it('changes nothing for the same entry twice', () => {
    const trail = [entry('a')];
    expect(moveTrail(trail, entry('a'), 'PUSH')).toBe(trail);
  });
});

describe('isUnder', () => {
  it('matches the page itself and pages below it, with or without a query or hash', () => {
    expect(isUnder('/word-builder', '/word-builder')).toBe(true);
    expect(isUnder('/word-builder/duel/abc', '/word-builder')).toBe(true);
    expect(isUnder('/word-builder?play=round', '/word-builder')).toBe(true);
    expect(isUnder('/word-builder#top', '/word-builder')).toBe(true);
    expect(isUnder('/word-builder-x', '/word-builder')).toBe(false);
    expect(isUnder('/games', '/word-builder')).toBe(false);
  });
});

describe('stepsBack', () => {
  const trail = [entry('g', '/games'), entry('w1', '/word-builder'), entry('w2', '/word-builder?play=round')];
  const notGame = (page: string) => !isUnder(page, '/word-builder');

  it('finds the nearest earlier page that fits, counting the steps from the open page', () => {
    expect(stepsBack(trail, 'w2', notGame)).toEqual({ page: '/games', steps: 2 });
    expect(stepsBack(trail, 'w1', notGame)).toEqual({ page: '/games', steps: 1 });
  });

  it('counts the top as the page before when the open page is not in the trail yet', () => {
    expect(stepsBack([entry('g', '/games')], 'new', notGame)).toEqual({ page: '/games', steps: 1 });
  });

  it('is null when no earlier page fits', () => {
    expect(stepsBack(trail, 'g', notGame)).toBeNull();
    expect(stepsBack([], 'x', notGame)).toBeNull();
  });
});
