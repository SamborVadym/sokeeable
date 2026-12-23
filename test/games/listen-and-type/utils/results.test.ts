import { countNote, praiseKey } from '../../../../src/games/listen-and-type/utils/results';

const answered = (marks: string) => [...marks].map((mark) => ({ text: 'x', typed: 'x', mark: mark as 'r', meaning: null, uk: null }));

describe('the end screen’s lines', () => {
  it('praises more for more right without a clue', () => {
    expect(praiseKey(answered('rrrrrrrrrr'), 10)).toBe('results.perfect');
    expect(praiseKey(answered('rrrrrrcwww'), 10)).toBe('results.good');
    expect(praiseKey(answered('rrcccwwwww'), 10)).toBe('results.practice');
  });

  it('says whether the round counts, and why not', () => {
    const base = { ended: false, online: true, signedIn: true, counted: true, points: 3 };
    expect(countNote(base)).toBe('results.points');
    expect(countNote({ ...base, points: 0 })).toBe('results.counts');
    expect(countNote({ ...base, counted: false })).toBe('results.notCounted');
    expect(countNote({ ...base, signedIn: false })).toBe('results.signIn');
    expect(countNote({ ...base, online: false })).toBe('results.offline');
    expect(countNote({ ...base, ended: true })).toBe('results.ended');
  });
});
