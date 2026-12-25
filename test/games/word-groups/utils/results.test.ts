import { countNote, praiseKey, titleKey } from '../../../../src/games/word-groups/utils/results';

describe('the end screen', () => {
  it('names the end: solved, out of mistakes, or ended early', () => {
    expect(titleKey(true, 2)).toBe('results.title');
    expect(titleKey(false, 0)).toBe('results.won');
    expect(titleKey(false, 1)).toBe('results.lost');
  });

  it('praises by groups found and mistakes', () => {
    expect(praiseKey(4, 4, 0)).toBe('results.perfect');
    expect(praiseKey(3, 3, 2)).toBe('results.solved');
    expect(praiseKey(1, 4, 4)).toBe('results.good');
    expect(praiseKey(0, 4, 4)).toBe('results.practice');
  });

  it('says why a round counts or not', () => {
    const base = { ended: false, online: true, signedIn: true, counted: true, points: 6 };
    expect(countNote({ ...base, ended: true })).toBe('results.ended');
    expect(countNote({ ...base, online: false })).toBe('results.offline');
    expect(countNote({ ...base, signedIn: false })).toBe('results.signIn');
    expect(countNote({ ...base, counted: false })).toBe('results.notCounted');
    expect(countNote(base)).toBe('results.points');
    expect(countNote({ ...base, points: 0 })).toBe('results.counts');
  });
});
