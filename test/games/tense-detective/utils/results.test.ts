import type { Answered, Mark } from '../../../../src/games/tense-detective/types/tense';
import { countNote, markKey, markOf, praiseKey, solvedCount, verdictKey } from '../../../../src/games/tense-detective/utils/results';

const answered = (marks: readonly Mark[]): Answered[] =>
  marks.map((mark, index) => ({ lesson: 1, situation: `s${index}`, picked: 'p', answer: `a${index}`, tense: 'present-simple', mark, whyEn: 'w', whyUk: 'в' }));

describe('Tense Detective results', () => {
  it('counts only situations solved with the meaning and praises by how many', () => {
    expect(solvedCount(answered(['r', 'h', 'w', 'r']))).toBe(2);
    expect(praiseKey(answered(Array(10).fill('r')), 10)).toBe('results.perfect');
    expect(praiseKey(answered([...Array(6).fill('r'), 'h', 'w', 'w', 'w']), 10)).toBe('results.good');
    expect(praiseKey(answered(['r', 'h', 'w']), 10)).toBe('results.practice');
  });

  it('says why a round counts or not', () => {
    const base = { ended: false, online: true, signedIn: true, counted: true, points: 4 };
    expect(countNote({ ...base, ended: true })).toBe('results.ended');
    expect(countNote({ ...base, online: false })).toBe('results.offline');
    expect(countNote({ ...base, signedIn: false })).toBe('results.signIn');
    expect(countNote({ ...base, counted: false })).toBe('results.notCounted');
    expect(countNote(base)).toBe('results.points');
    expect(countNote({ ...base, points: 0 })).toBe('results.counts');
  });

  it('marks a sentence and names each mark', () => {
    expect(markOf(false, true)).toBe('w');
    expect(markOf(true, true)).toBe('r');
    expect(markOf(true, false)).toBe('h');
    expect(['r', 'h', 'w'].map((mark) => markKey(mark as Mark))).toEqual(['results.solved', 'results.half', 'results.wrong']);
    expect(['r', 'h', 'w'].map((mark) => verdictKey(mark as Mark))).toEqual(['round.correct', 'round.half', 'round.wrong']);
  });
});
