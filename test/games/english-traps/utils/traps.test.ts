import type { Trap, TrapReveal, TrapsState } from '../../../../src/games/english-traps/types/traps';
import { explanationOf, initialTrapsState, isChecking, isFinished, presentTrap, reduceTraps, revealLocally, summarizeTraps } from '../../../../src/games/english-traps/utils/traps';

const trap = (id: string, topic: Trap['topic'] = 'calque'): Trap => ({
  id,
  topic,
  level: 'A2',
  prompt: `Prompt ${id} ___.`,
  options: ['right', 'wrong a', 'wrong b', 'wrong c'],
  correctIndex: 0,
  explanationUk: 'Пояснення.',
  explanationEn: 'Why.',
  example: 'An example.',
});

const reveal = (streak: number, best = streak): TrapReveal => ({ answer: 'right', explanationUk: 'Пояснення.', explanationEn: 'Why.', example: 'An example.', streak, best });

const loaded = (traps: Trap[], from: TrapsState = initialTrapsState): TrapsState =>
  reduceTraps(reduceTraps(from, { type: 'loading' }), { type: 'loaded', traps, seed: 42 });

describe('a round of traps', () => {
  it('explains in the wanted language, and in Ukrainian when there is no English explanation', () => {
    expect(explanationOf(reveal(1), true)).toEqual({ lang: 'en', text: 'Why.' });
    expect(explanationOf(reveal(1), false)).toEqual({ lang: 'uk', text: 'Пояснення.' });
    expect(explanationOf({ ...reveal(1), explanationEn: null }, true)).toEqual({ lang: 'uk', text: 'Пояснення.' });
  });

  it('shuffles the options the same way for the same seed, and knows the right one once revealed', () => {
    const shown = presentTrap(trap('a'), 42, 0);
    expect(shown).toEqual(presentTrap(trap('a'), 42, 0));
    expect(shown.correct).toBeNull();
    expect([...shown.options].sort()).toEqual(['right', 'wrong a', 'wrong b', 'wrong c']);
    const answered = presentTrap(trap('a'), 42, 0, reveal(1));
    expect(answered.options[answered.correct ?? -1]).toBe('right');
  });

  it('checks a bundled trap in the browser, counting the streak', () => {
    expect(revealLocally(trap('a'), 'right', 2, 2)).toEqual(reveal(3, 3));
    expect(revealLocally(trap('a'), 'wrong a', 2, 5)).toEqual(reveal(0, 5));
  });

  it('takes one answer per trap, waits for it to be checked, and sums up the round with the streak', () => {
    let state = loaded([trap('a', 'calque'), trap('b', 'false-friend')]);
    expect(reduceTraps(state, { type: 'next' })).toBe(state);
    expect(reduceTraps(state, { type: 'revealed', reveal: reveal(1) })).toBe(state);
    const first = presentTrap(trap('a'), 42, 0, reveal(1));
    state = reduceTraps(state, { type: 'pick', index: first.correct ?? -1 });
    expect(isChecking(state)).toBe(true);
    expect(reduceTraps(state, { type: 'pick', index: 3 })).toBe(state);
    expect(reduceTraps(state, { type: 'next' })).toBe(state);
    state = reduceTraps(state, { type: 'revealed', reveal: reveal(1) });
    expect(reduceTraps(state, { type: 'failed' })).toBe(state);
    state = reduceTraps(state, { type: 'next' });

    const second = presentTrap(trap('b', 'false-friend'), 42, 1, reveal(0, 1));
    const wrong = ((second.correct ?? 0) + 1) % 4;
    state = reduceTraps(state, { type: 'pick', index: wrong });
    state = reduceTraps(state, { type: 'failed' });
    expect(state).toMatchObject({ failed: true, picks: [first.correct] });
    state = reduceTraps(state, { type: 'pick', index: wrong });
    expect(state.failed).toBe(false);
    state = reduceTraps(state, { type: 'revealed', reveal: reveal(0, 1) });
    state = reduceTraps(state, { type: 'next' });
    expect(isFinished(state)).toBe(true);
    expect(reduceTraps(state, { type: 'pick', index: 0 })).toBe(state);
    expect(reduceTraps(state, { type: 'next' })).toBe(state);
    const summary = summarizeTraps(state);
    expect(summary).toMatchObject({
      score: 1,
      total: 2,
      streak: 0,
      best: 1,
      topics: [
        { topic: 'false-friend', correct: 0, total: 1 },
        { topic: 'calque', correct: 1, total: 1 },
      ],
    });
    expect(summary.missed.map(({ presented }) => presented.trap.id)).toEqual(['b']);
    expect(reduceTraps(initialTrapsState, { type: 'pick', index: 0 })).toBe(initialTrapsState);

    // The next round keeps the streak; a restart (a new run) doesn't.
    expect(loaded([trap('c')], state)).toMatchObject({ best: 1, step: 0, picks: [] });
    expect(reduceTraps(state, { type: 'restart' })).toBe(initialTrapsState);
  });
});
