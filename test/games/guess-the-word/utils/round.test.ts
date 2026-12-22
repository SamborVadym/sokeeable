import type { GuessFinish } from '../../../../src/games/guess-the-word/types/guess';
import { markGuess } from '../../../../src/games/guess-the-word/utils/marks';
import { initialGuessState, reduceGuess, type GuessState } from '../../../../src/games/guess-the-word/utils/round';

const round = { run: 'r1', daily: null, number: null, guesses: [], over: false, solved: false };
const playing = reduceGuess(initialGuessState, { type: 'loaded', round });
const finish: GuessFinish = { word: 'plant', meaning: 'A living thing.', uk: 'рослина', solved: false, guesses: [], daily: null, number: null, ended: true, counted: false, points: 0 };
const typed = (state: GuessState, word: string) => [...word].reduce((next, letter) => reduceGuess(next, { type: 'type', letter }), state);

describe('a round’s state', () => {
  it('types up to five letters a-z and deletes them', () => {
    const state = typed(playing, 'plates1');
    expect(state.typed).toBe('plate');
    expect(reduceGuess(state, { type: 'back' }).typed).toBe('plat');
    expect(reduceGuess(initialGuessState, { type: 'back' })).toBe(initialGuessState);
  });

  it('waits for the server, takes a marked try, and turns down a rejected one', () => {
    const sent = reduceGuess(typed(playing, 'plate'), { type: 'sent' });
    expect(sent.checking).toBe(true);
    expect(reduceGuess(sent, { type: 'type', letter: 'a' })).toBe(sent);
    const rejected = reduceGuess(sent, { type: 'replied', reply: { ok: false, word: 'plate', reason: 'unknown' } });
    expect(rejected).toEqual(expect.objectContaining({ checking: false, typed: 'plate', feedback: expect.objectContaining({ reason: 'unknown' }) }));
    const taken = reduceGuess(sent, { type: 'replied', reply: { ok: true, word: 'plate', marks: markGuess('plate', 'plant'), tries: 1, over: false, solved: false } });
    expect(taken).toEqual(expect.objectContaining({ typed: '', phase: 'playing', guesses: [{ word: 'plate', marks: markGuess('plate', 'plant') }] }));
    const over = reduceGuess(sent, { type: 'replied', reply: { ok: true, word: 'plant', marks: markGuess('plant', 'plant'), tries: 1, over: true, solved: true } });
    expect(over.phase).toBe('finishing');
    expect(reduceGuess(sent, { type: 'replied', reply: null }).phase).toBe('failed');
    expect(reduceGuess(initialGuessState, { type: 'replied', reply: null })).toBe(initialGuessState);
    expect(reduceGuess(playing, { type: 'rejected', reason: 'short' }).feedback?.reason).toBe('short');
    expect(reduceGuess(initialGuessState, { type: 'rejected', reason: 'short' })).toBe(initialGuessState);
    expect(reduceGuess(initialGuessState, { type: 'sent' })).toBe(initialGuessState);
  });

  it('goes to the end when the word comes, or fails without it', () => {
    const ending = reduceGuess(playing, { type: 'end' });
    expect(ending.phase).toBe('finishing');
    expect(reduceGuess(ending, { type: 'finished', finish })).toEqual(expect.objectContaining({ phase: 'done', finish }));
    expect(reduceGuess(ending, { type: 'finished', finish: null }).phase).toBe('failed');
    expect(reduceGuess(playing, { type: 'finished', finish })).toBe(playing);
    expect(reduceGuess(initialGuessState, { type: 'end' })).toBe(initialGuessState);
  });

  it('starts a round that is over at its end, shows a kept result, fails and resets', () => {
    expect(reduceGuess(initialGuessState, { type: 'loaded', round: { ...round, over: true } }).phase).toBe('finishing');
    expect(reduceGuess(playing, { type: 'shown', finish })).toEqual(expect.objectContaining({ phase: 'done', finish, kept: true }));
    expect(reduceGuess(playing, { type: 'failed' }).phase).toBe('failed');
    expect(reduceGuess(playing, { type: 'loading' }).phase).toBe('loading');
    expect(reduceGuess(playing, { type: 'reset' })).toBe(initialGuessState);
    expect(reduceGuess(playing, { type: 'nothing' } as never)).toBe(playing);
  });
});
