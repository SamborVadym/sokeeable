import { faceLabel, hurry, POINT_ROWS, resultNoteKey } from '../../../../src/games/word-dice/utils/format';

describe('formatting', () => {
  it('writes a face as a capital or "Qu"', () => {
    expect(faceLabel('a')).toBe('A');
    expect(faceLabel('qu')).toBe('Qu');
  });

  it('hurries for the last 15 seconds', () => {
    expect(hurry(16)).toBe(false);
    expect(hurry(15)).toBe(true);
  });

  it('lists the points for 3 to 6 letters, then 7 or more', () => {
    expect(POINT_ROWS).toEqual([
      { letters: 3, points: 1, orMore: false },
      { letters: 4, points: 2, orMore: false },
      { letters: 5, points: 3, orMore: false },
      { letters: 6, points: 4, orMore: false },
      { letters: 7, points: 5, orMore: true },
    ]);
  });

  it('says what the score means', () => {
    const base = { online: true, signedIn: true, ended: false, counted: true, score: 20, best: 10 };
    expect(resultNoteKey({ ...base, online: false })).toBe('results.offline');
    expect(resultNoteKey({ ...base, ended: true })).toBe('results.ended');
    expect(resultNoteKey({ ...base, signedIn: false })).toBe('results.signIn');
    expect(resultNoteKey({ ...base, counted: false })).toBe('results.signIn');
    expect(resultNoteKey({ ...base, best: null })).toBe('results.first');
    expect(resultNoteKey(base)).toBe('results.record');
    expect(resultNoteKey({ ...base, score: 10 })).toBe('results.best');
  });
});
