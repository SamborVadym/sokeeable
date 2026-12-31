import type { Puzzle, PuzzleReply, RoundState } from '../../../../src/games/verb-shuffle/types/verbs';
import { initialRound, reduceRound } from '../../../../src/games/verb-shuffle/utils/round';

const puzzle: Puzzle = { pos: 1, mode: 'easy', verb: 'go', uk: 'йти', sentences: ['A ___.', 'B ___.', 'C ___.'], forms: ['goes', 'went', 'is going'] };
const reply: PuzzleReply = {
  results: [
    { correct: true, answer: 'goes', tense: 'Present Simple', whyEn: 'x.', whyUk: 'х.', clue: 'A' },
    { correct: false, answer: 'went', tense: 'Past Simple', whyEn: 'y.', whyUk: 'у.', clue: 'B' },
    { correct: false, answer: 'is going', tense: 'Present Continuous', whyEn: 'z.', whyUk: 'з.', clue: 'C' },
  ],
  right: 1,
  over: false,
  next: { ...puzzle, pos: 2 },
  counted: false,
  points: 0,
};
const playing = reduceRound(initialRound, { type: 'loaded', start: { run: 'r', mode: 'easy', total: 5, puzzle } });

const fill = (state: RoundState, forms: string[]) =>
  forms.reduce((next, form, index) => reduceRound(reduceRound(next, { type: 'tapForm', form }), { type: 'tapGap', index }), state);

describe('a round of Verb Shuffle', () => {
  it('ignores forms that aren’t the puzzle’s, gaps that don’t exist, and Check before every gap is filled', () => {
    expect(reduceRound(playing, { type: 'tapForm', form: 'gone' })).toBe(playing);
    expect(reduceRound(playing, { type: 'tapGap', index: 3 })).toBe(playing);
    expect(reduceRound(playing, { type: 'checking' })).toBe(playing);
    expect(reduceRound(initialRound, { type: 'tapGap', index: 0 })).toBe(initialRound);
  });

  it('checks, keeps every answer with what was placed, then moves on or finishes', () => {
    const full = fill(playing, ['goes', 'is going', 'went']);
    const checking = reduceRound(full, { type: 'checking' });
    expect(checking.checking).toBe(true);
    // Nothing moves while it is checked.
    expect(reduceRound(checking, { type: 'tapGap', index: 0 })).toBe(checking);
    const replied = reduceRound(checking, { type: 'replied', reply });
    expect(replied.answered).toHaveLength(3);
    expect(replied.answered[1]).toMatchObject({ placed: 'is going', answer: 'went', sentence: 'B ___.', verb: 'go' });
    // A second reply changes nothing.
    expect(reduceRound(replied, { type: 'replied', reply }).answered).toHaveLength(3);
    const next = reduceRound(replied, { type: 'next' });
    expect(next.puzzle?.pos).toBe(2);
    expect(next.placing.placed).toEqual([null, null, null]);
    expect(reduceRound(next, { type: 'next' })).toBe(next);
    const last = reduceRound(checking, { type: 'replied', reply: { ...reply, over: true, next: null } });
    expect(reduceRound(last, { type: 'next' }).phase).toBe('finished');
  });

  it('fails, and ends early', () => {
    expect(reduceRound(playing, { type: 'failed' }).phase).toBe('failed');
    expect(reduceRound(playing, { type: 'ended' })).toMatchObject({ phase: 'finished', ended: true });
    expect(reduceRound(initialRound, { type: 'loading', mode: 'hard' })).toMatchObject({ phase: 'loading', mode: 'hard' });
  });
});
