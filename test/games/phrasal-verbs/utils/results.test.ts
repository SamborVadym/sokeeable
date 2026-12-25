import type { Answered } from '../../../../src/games/phrasal-verbs/types/phrasal';
import { countNote, praiseKey, splitGap } from '../../../../src/games/phrasal-verbs/utils/results';

const answer = (correct: boolean): Answered => ({ sentence: 's ___', picked: 'up', answer: 'up', correct, phrase: 'p', meaning: 'm', uk: 'u' });
const of = (right: number) => [...Array.from({ length: right }, () => answer(true)), ...Array.from({ length: 10 - right }, () => answer(false))];

describe('the end screen’s lines', () => {
  it('praises by right answers', () => {
    expect(praiseKey(of(10), 10)).toBe('results.perfect');
    expect(praiseKey(of(6), 10)).toBe('results.good');
    expect(praiseKey(of(5), 10)).toBe('results.practice');
  });

  it('says why a round counts or doesn’t', () => {
    const base = { ended: false, online: true, signedIn: true, counted: true, points: 3 };
    expect(countNote(base)).toBe('results.points');
    expect(countNote({ ...base, points: 0 })).toBe('results.counts');
    expect(countNote({ ...base, counted: false })).toBe('results.notCounted');
    expect(countNote({ ...base, signedIn: false })).toBe('results.signIn');
    expect(countNote({ ...base, online: false })).toBe('results.offline');
    expect(countNote({ ...base, ended: true })).toBe('results.ended');
  });

  it('splits a sentence at its gap', () => {
    expect(splitGap('I give ___ smoking.')).toEqual({ before: 'I give ', after: ' smoking.' });
    expect(splitGap('No gap.')).toEqual({ before: 'No gap.', after: '' });
  });
});
