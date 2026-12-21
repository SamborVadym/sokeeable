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

describe('navItems with bug reports', () => {
  it('adds "Report a bug" last, only in the panel, where reports can be sent', () => {
    expect(navItems(false, true).map((item) => item.id)).toEqual(['home', 'games', 'stats', 'report']);
    expect(navItems(true, true).at(-1)).toEqual({ id: 'report', to: '/report-bug', inBar: false });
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
