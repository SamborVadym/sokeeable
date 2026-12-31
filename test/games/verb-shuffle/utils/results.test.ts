import { countNote, filled, praiseKey } from '../../../../src/games/verb-shuffle/utils/results';

describe('the end of a round', () => {
  it('praises more for more right', () => {
    expect(praiseKey(15, 15)).toBe('results.perfect');
    expect(praiseKey(9, 15)).toBe('results.good');
    expect(praiseKey(8, 15)).toBe('results.practice');
  });

  it('says why a round counts or not', () => {
    const base = { ended: false, online: true, signedIn: true, counted: true, points: 3 };
    expect(countNote(base)).toBe('results.points');
    expect(countNote({ ...base, points: 0 })).toBe('results.counts');
    expect(countNote({ ...base, counted: false })).toBe('results.notCounted');
    expect(countNote({ ...base, signedIn: false })).toBe('results.signIn');
    expect(countNote({ ...base, online: false })).toBe('results.offline');
    expect(countNote({ ...base, ended: true })).toBe('results.ended');
  });

  it('fills a sentence’s gap', () => {
    expect(filled('She ___ home.', 'went')).toBe('She went home.');
  });
});
