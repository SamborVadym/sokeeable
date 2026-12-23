import { answer, answered, currentCard, dueLeft, finishSession, progressOf, reveal, startSession } from '../../../../src/games/word-builder/utils/review';

describe('a review session', () => {
  it('shows the words in order, counts first answers, and brings a missed word back once at the end', () => {
    let session = startSession(['apple', 'bread']);
    expect(currentCard(session)).toEqual({ word: 'apple', retry: false });
    expect(progressOf(session)).toEqual({ position: 1, total: 2, retry: false });
    // An answer before the meaning shows does nothing.
    expect(answer(session, 'good')).toBe(session);
    session = answer(reveal(session), 'again');
    expect(session.revealed).toBe(false);
    session = answer(reveal(session), 'good');
    expect(currentCard(session)).toEqual({ word: 'apple', retry: true });
    expect(progressOf(session)).toEqual({ position: 2, total: 2, retry: true });
    // The retry isn't counted, and a miss on it doesn't bring it back again.
    session = answer(reveal(session), 'again');
    expect(session.done).toBe(true);
    expect(currentCard(session)).toBeNull();
    expect(session.tally).toEqual({ again: 1, hard: 0, good: 1 });
    expect(answered(session.tally)).toBe(2);
    expect(reveal(session)).toBe(session);
  });

  it('can end early, keeping the answers given', () => {
    let session = answer(reveal(startSession(['apple', 'bread', 'cheese'])), 'hard');
    session = finishSession(session);
    expect(session.done).toBe(true);
    expect(session.tally.hard).toBe(1);
    expect(dueLeft(12, session.tally)).toBe(11);
    expect(dueLeft(0, session.tally)).toBe(0);
  });

  it('is over at once with nothing to review', () => {
    const session = startSession([]);
    expect(session.done).toBe(true);
    expect(progressOf(session)).toEqual({ position: 0, total: 0, retry: false });
  });
});
