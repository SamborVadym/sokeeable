import { initialSwipeState, isOver, msLeft, reduceSwipe, type SwipeState } from '../../../../src/games/swipe-cards/utils/round';

const round = { run: 'r', cards: [{ word: 'a', definition: 'A.' }, { word: 'b', definition: 'B.' }], answered: 0, correct: 0, wrong: 0, msLeft: 60_000 };
const playing = reduceSwipe(initialSwipeState, { type: 'loaded', round, now: 1000 });

describe('a round’s state', () => {
  it('moves to the next card on each answer, and takes 3 seconds off after a wrong one', () => {
    const right = reduceSwipe(playing, { type: 'answered', yes: true, right: true });
    expect(right).toMatchObject({ index: 1, correct: 1, wrong: 0, deadline: 61_000, last: { index: 0, yes: true, right: true } });
    const wrong = reduceSwipe(right, { type: 'answered', yes: false, right: false });
    expect(wrong).toMatchObject({ index: 2, correct: 1, wrong: 1, deadline: 58_000 });
    // No card left, or not playing: nothing changes.
    expect(reduceSwipe(wrong, { type: 'answered', yes: true, right: true })).toBe(wrong);
    expect(reduceSwipe(initialSwipeState, { type: 'answered', yes: true, right: true })).toBe(initialSwipeState);
    expect(isOver(wrong, 2000)).toBe(true);
  });

  it('runs a clock that never goes below zero', () => {
    expect(msLeft(playing, 31_000)).toBe(30_000);
    expect(msLeft(playing, 99_000)).toBe(0);
    expect(msLeft(initialSwipeState, 0)).toBe(0);
    expect(isOver(playing, 31_000)).toBe(false);
    expect(isOver(playing, 61_000)).toBe(true);
  });

  it('finishes with the server’s counts, or is lost when there is no result', () => {
    const finishing = reduceSwipe(playing, { type: 'timeUp' });
    const finish = { correct: 5, wrong: 1, mistakes: [], counted: true, best: null };
    expect(reduceSwipe(finishing, { type: 'finished', finish })).toMatchObject({ phase: 'done', correct: 5, wrong: 1 });
    expect(reduceSwipe(finishing, { type: 'finished', finish: null }).phase).toBe('failed');
    expect(reduceSwipe(playing, { type: 'finished', finish })).toBe(playing);
    expect(reduceSwipe(initialSwipeState, { type: 'timeUp' })).toBe(initialSwipeState);
  });

  it('ends early (End game), keeping the counts when the result can’t be read, and stays ended', () => {
    const ended = reduceSwipe(reduceSwipe(playing, { type: 'answered', yes: true, right: true }), { type: 'end' });
    expect(ended).toMatchObject({ phase: 'ended', correct: 1 });
    expect(reduceSwipe(ended, { type: 'endedWith', finish: null })).toBe(ended);
    expect(reduceSwipe(ended, { type: 'endedWith', finish: { correct: 2, wrong: 0, mistakes: [], counted: false, best: null } })).toMatchObject({ correct: 2 });
    expect(reduceSwipe(ended, { type: 'failed' })).toBe(ended);
    expect(reduceSwipe(initialSwipeState, { type: 'end' })).toBe(initialSwipeState);
    expect(reduceSwipe(playing, { type: 'endedWith', finish: null })).toBe(playing);
  });

  it('loads, fails and resets', () => {
    expect(reduceSwipe(playing, { type: 'loading' }).phase).toBe('loading');
    expect(reduceSwipe(playing, { type: 'failed' }).phase).toBe('failed');
    expect(reduceSwipe(playing, { type: 'reset' })).toBe(initialSwipeState);
    expect(reduceSwipe(playing, { type: 'unknown' } as never)).toBe(playing);
    const noDeadline: SwipeState = { ...playing, deadline: null };
    expect(reduceSwipe(noDeadline, { type: 'answered', yes: true, right: false }).deadline).toBeNull();
  });
});
