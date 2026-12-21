import { isActivePath, navItems } from '../../src/utils/siteMenu';

describe('navItems', () => {
  it('lists Home, Games and Statistics for everyone', () => {
    expect(navItems(false).map((item) => item.id)).toEqual(['home', 'games', 'stats']);
  });

  it('adds Duels and the profile for a signed-in player; the profile stays out of the bar', () => {
    const items = navItems(true);
    expect(items.map((item) => item.id)).toEqual(['home', 'games', 'stats', 'duels', 'profile']);
    expect(items.filter((item) => !item.inBar).map((item) => item.id)).toEqual(['profile']);
  });
});

describe('isActivePath', () => {
  it('marks Home only on the home page', () => {
    expect(isActivePath('/', '/')).toBe(true);
    expect(isActivePath('/stats', '/')).toBe(false);
  });

  it('marks a page on itself and below it, but not on a page that only starts the same', () => {
    expect(isActivePath('/stats', '/stats')).toBe(true);
    expect(isActivePath('/stats/more', '/stats')).toBe(true);
    expect(isActivePath('/statsx', '/stats')).toBe(false);
  });
});
