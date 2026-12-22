import type { DiceRound, Finish } from '../../../../src/games/word-dice/types/dice';
import { formatClock, initialDiceState, localFinish, localReply, reduceDice, secondsLeft } from '../../../../src/games/word-dice/utils/round';

const ROUND: DiceRound = { run: 'r1', tiles: ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'], secondsLeft: 180, found: ['cat'], score: 1 };
const FINISH: Finish = { score: 3, words: [{ word: 'cat', uk: 'кіт' }], counted: true, best: null };

const playing = () => reduceDice(reduceDice(initialDiceState, { type: 'loading' }), { type: 'loaded', round: ROUND, now: 1000 });

describe('a round', () => {
  it('starts with the server’s tiles, words, score and deadline', () => {
    const state = playing();
    expect(state).toEqual(expect.objectContaining({ phase: 'playing', found: ['cat'], score: 1, deadline: 181_000 }));
    expect(secondsLeft(state, 1000)).toBe(180);
    expect(secondsLeft(state, 180_500)).toBe(1);
    expect(secondsLeft(state, 999_999)).toBe(0);
    expect(secondsLeft(initialDiceState, 0)).toBe(0);
  });

  it('adds a counted word with its new score, newest first, and remembers why another didn’t count', () => {
    let state = reduceDice(playing(), { type: 'sent' });
    expect(state.waiting).toBe(1);
    state = reduceDice(state, { type: 'replied', reply: { ok: true, word: 'seat', points: 2, score: 3 } });
    expect(state).toEqual(expect.objectContaining({ waiting: 0, found: ['seat', 'cat'], score: 3 }));
    expect(state.feedback).toEqual(expect.objectContaining({ ok: true, word: 'seat', points: 2 }));
    state = reduceDice(state, { type: 'replied', reply: { ok: true, word: 'seat', points: 2, score: 3 } });
    expect(state.found).toEqual(['seat', 'cat']);
    state = reduceDice(state, { type: 'replied', reply: { ok: false, word: 'xyz', reason: 'unknown' } });
    expect(state.feedback).toEqual(expect.objectContaining({ ok: false, reason: 'unknown' }));
    expect(reduceDice(state, { type: 'replied', reply: null }).feedback).toBe(state.feedback);
  });

  it('sends nothing once the time is over, then shows the end', () => {
    const over = reduceDice(playing(), { type: 'timeUp' });
    expect(over.phase).toBe('finishing');
    expect(reduceDice(over, { type: 'sent' }).waiting).toBe(0);
    expect(reduceDice(over, { type: 'timeUp' })).toBe(over);
    expect(reduceDice(over, { type: 'finished', finish: FINISH })).toEqual(expect.objectContaining({ phase: 'done', score: 3, finish: FINISH }));
    expect(reduceDice(over, { type: 'finished', finish: null }).phase).toBe('failed');
    expect(reduceDice(playing(), { type: 'finished', finish: FINISH }).phase).toBe('playing');
    expect(reduceDice(initialDiceState, { type: 'timeUp' }).phase).toBe('intro');
  });

  it('ends early with End game and then takes the words found', () => {
    const ended = reduceDice(playing(), { type: 'end' });
    expect(ended.phase).toBe('ended');
    expect(reduceDice(ended, { type: 'endedWith', finish: FINISH })).toEqual(expect.objectContaining({ finish: FINISH, score: 3 }));
    expect(reduceDice(ended, { type: 'endedWith', finish: null })).toEqual(expect.objectContaining({ finish: null, score: 1 }));
    expect(reduceDice(initialDiceState, { type: 'end' }).phase).toBe('intro');
    expect(reduceDice(playing(), { type: 'endedWith', finish: FINISH }).phase).toBe('playing');
    expect(reduceDice(reduceDice(playing(), { type: 'failed' }), { type: 'end' }).phase).toBe('ended');
  });

  it('resets, and ignores an unknown action', () => {
    expect(reduceDice(playing(), { type: 'reset' })).toBe(initialDiceState);
    expect(reduceDice(initialDiceState, { type: 'nothing' } as never)).toBe(initialDiceState);
  });

  it('writes the clock as minutes and seconds', () => {
    expect(formatClock(180)).toBe('3:00');
    expect(formatClock(65)).toBe('1:05');
    expect(formatClock(0)).toBe('0:00');
  });
});

describe('a round in the browser', () => {
  const local = { tiles: ROUND.tiles, dictionary: new Set(['cat', 'cats', 'quit', 'scattered', 'catsiearn']) };

  it('checks words like the database', () => {
    expect(localReply(local, [], 0, [0, 1, 2])).toEqual({ ok: true, word: 'cat', points: 1, score: 1 });
    expect(localReply(local, [], 0, [4, 5, 2])).toEqual({ ok: true, word: 'quit', points: 2, score: 2 });
    expect(localReply(local, ['cat'], 1, [0, 1, 2])).toEqual({ ok: false, word: 'cat', reason: 'found' });
    expect(localReply(local, [], 0, [0, 1])).toEqual({ ok: false, word: 'ca', reason: 'short' });
    expect(localReply(local, [], 0, [0, 1, 2, 3, 5, 6, 7, 8, 9])).toEqual({ ok: true, word: 'catsiearn', points: 5, score: 5 });
    expect(localReply(local, [], 0, [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11])).toEqual({ ok: false, word: 'catsiearnod', reason: 'long' });
    expect(localReply(local, [], 0, [2, 1, 0])).toEqual({ ok: false, word: 'tac', reason: 'unknown' });
    expect(localReply(local, [], 0, [0, 0])).toEqual({ ok: false, word: '', reason: 'path' });
  });

  it('ends with the words found in order, never counted', () => {
    expect(localFinish(['cats', 'cat'], 3)).toEqual({ score: 3, words: [{ word: 'cat', uk: null }, { word: 'cats', uk: null }], counted: false, best: null });
  });
});
