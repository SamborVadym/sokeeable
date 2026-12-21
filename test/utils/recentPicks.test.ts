import { RECENT_LIMIT, freshFirst, pickFresh, readRecent, rememberRecent, withRecent } from '../../src/utils/recentPicks';

describe('recent picks', () => {
  it('reads the tab’s list, ignoring anything that isn’t a list of strings', () => {
    expect(readRecent('game:recent')).toEqual([]);
    sessionStorage.setItem('game:recent', JSON.stringify(['a', 3, 'b']));
    expect(readRecent('game:recent')).toEqual(['a', 'b']);
    sessionStorage.setItem('game:recent', '{"a":1}');
    expect(readRecent('game:recent')).toEqual([]);
    sessionStorage.setItem('game:recent', 'not json');
    expect(readRecent('game:recent')).toEqual([]);
  });

  it('moves picks to the end, without duplicates, and keeps only the latest', () => {
    expect(withRecent(['a', 'b', 'c'], ['a', 'd', 'd'])).toEqual(['b', 'c', 'a', 'd']);
    expect(withRecent(['a', 'b', 'c'], ['d'], 2)).toEqual(['c', 'd']);
    const many = Array.from({ length: RECENT_LIMIT + 5 }, (_, index) => `w${index}`);
    expect(withRecent([], many)).toHaveLength(RECENT_LIMIT);
  });

  it('remembers picks in the tab, and shrugs when storage is blocked', () => {
    rememberRecent('game:recent', ['a']);
    rememberRecent('game:recent', ['b', 'a']);
    expect(readRecent('game:recent')).toEqual(['b', 'a']);
    const blocked = { getItem: () => null, setItem: () => { throw new Error('full'); } } as unknown as Storage;
    expect(() => rememberRecent('game:recent', ['c'], blocked)).not.toThrow();
  });

  it('deals unseen items first, then the ones dealt longest ago', () => {
    expect(freshFirst(['a', 'b', 'c', 'd'], ['c', 'a'], () => 0.5).slice(0, 2).sort()).toEqual(['b', 'd']);
    expect(freshFirst(['a', 'b', 'c', 'd'], ['c', 'a'], () => 0.5).slice(2)).toEqual(['c', 'a']);
    expect(freshFirst(['a', 'b'], ['x'], () => 0.1)).toHaveLength(2);
  });

  it('picks one unseen item at random, else the oldest', () => {
    let calls = 0;
    const random = () => [0.9, 0.1, 0.5][calls++ % 3] as number;
    expect(pickFresh(['a', 'b', 'c'], [], random)).toBe('b');
    expect(pickFresh(['a', 'b', 'c'], ['b', 'c'], Math.random)).toBe('a');
    expect(pickFresh(['a', 'b', 'c'], ['b', 'c', 'a'], Math.random)).toBe('b');
    expect(() => pickFresh([], [], Math.random)).toThrow('empty list');
  });
});
