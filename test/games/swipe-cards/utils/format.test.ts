import { dragAnswer, dragLean, dragStyle, keyAnswer } from '../../../../src/games/swipe-cards/utils/drag';
import { formatClock, hurry, resultNoteKey } from '../../../../src/games/swipe-cards/utils/format';

describe('Swipe Cards formatting', () => {
  it('shows the clock, red for the last 10 seconds', () => {
    expect(formatClock(60)).toBe('1:00');
    expect(formatClock(7)).toBe('0:07');
    expect(hurry(10)).toBe(true);
    expect(hurry(11)).toBe(false);
  });

  it('picks the note under the score', () => {
    const base = { online: true, signedIn: true, ended: false, counted: true, score: 20, best: 15 };
    expect(resultNoteKey({ ...base, online: false })).toBe('results.offline');
    expect(resultNoteKey({ ...base, ended: true })).toBe('results.ended');
    expect(resultNoteKey({ ...base, signedIn: false })).toBe('results.signIn');
    expect(resultNoteKey({ ...base, counted: false })).toBe('results.notCounted');
    expect(resultNoteKey({ ...base, best: null })).toBe('results.first');
    expect(resultNoteKey(base)).toBe('results.record');
    expect(resultNoteKey({ ...base, score: 15 })).toBe('results.best');
  });
});

describe('dragging and keys', () => {
  it('answers a long drag, leans the card on the way, and tilts it a little', () => {
    expect(dragAnswer(90)).toBe(true);
    expect(dragAnswer(-120)).toBe(false);
    expect(dragAnswer(40)).toBeNull();
    expect(dragLean(40)).toBe('yes');
    expect(dragLean(-40)).toBe('no');
    expect(dragLean(10)).toBeNull();
    expect(dragStyle(0)).toBeUndefined();
    expect(dragStyle(600)).toEqual({ transform: 'translateX(600px) rotate(15deg)' });
    expect(dragStyle(-24)).toEqual({ transform: 'translateX(-24px) rotate(-2deg)' });
  });

  it('reads the arrow keys', () => {
    expect(keyAnswer('ArrowRight')).toBe(true);
    expect(keyAnswer('ArrowLeft')).toBe(false);
    expect(keyAnswer('a')).toBeNull();
  });
});
