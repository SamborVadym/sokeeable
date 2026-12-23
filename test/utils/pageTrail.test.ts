import { addToTrail, cameFrom, isUnder, TRAIL_LENGTH } from '../../src/utils/pageTrail';

describe('addToTrail', () => {
  it('adds a page last, once in a row, and keeps only the latest pages', () => {
    expect(addToTrail([], '/')).toEqual(['/']);
    const trail = ['/', '/games'];
    expect(addToTrail(trail, '/games')).toBe(trail);
    expect(addToTrail(trail, '/')).toEqual(['/', '/games', '/']);
    const full = Array.from({ length: TRAIL_LENGTH }, (_, n) => `/p${n}`);
    expect(addToTrail(full, '/new')).toEqual([...full.slice(1), '/new']);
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

describe('cameFrom', () => {
  it('is the latest page that is not the game’s own and not skipped', () => {
    expect(cameFrom(['/', '/games', '/word-builder', '/word-builder/duel/1'], '/word-builder')).toBe('/games');
    expect(cameFrom(['/stats', '/word-builder', '/report-bug'], '/word-builder', ['/report-bug'])).toBe('/stats');
  });

  it('is null when there is no such page', () => {
    expect(cameFrom([], '/word-builder')).toBeNull();
    expect(cameFrom(['/word-builder?play=round', '/word-builder'], '/word-builder')).toBeNull();
  });
});
