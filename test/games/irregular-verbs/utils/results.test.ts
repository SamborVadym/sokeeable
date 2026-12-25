import type { Answered, Mark } from '../../../../src/games/irregular-verbs/types/verbs';
import { countNote, praiseKey } from '../../../../src/games/irregular-verbs/utils/results';

const answered = (marks: string): Answered[] =>
  [...marks].map((mark, index) => ({
    base: `v${index}`,
    meaning: 'M.',
    translation: 't',
    past: ['a'],
    participle: ['b'],
    typedPast: '',
    typedParticiple: '',
    pastRight: mark === 'r',
    participleRight: mark === 'r',
    mark: mark as Mark,
  }));

describe('the end screen’s lines', () => {
  it('praises more for more verbs right', () => {
    expect(praiseKey(answered('rrrrrrrrrr'), 10)).toBe('results.perfect');
    expect(praiseKey(answered('rrrrrrhwtw'), 10)).toBe('results.good');
    expect(praiseKey(answered('rrhhwwttww'), 10)).toBe('results.practice');
  });

  it('says why a round counts or doesn’t', () => {
    const base = { ended: false, online: true, signedIn: true, counted: true, points: 3 };
    expect(countNote({ ...base, ended: true })).toBe('results.ended');
    expect(countNote({ ...base, online: false })).toBe('results.offline');
    expect(countNote({ ...base, signedIn: false })).toBe('results.signIn');
    expect(countNote({ ...base, counted: false })).toBe('results.notCounted');
    expect(countNote(base)).toBe('results.points');
    expect(countNote({ ...base, points: 0 })).toBe('results.counts');
  });
});
