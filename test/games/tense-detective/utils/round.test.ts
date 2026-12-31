import type { RoundState, SentenceReply, TenseItem, TenseStart } from '../../../../src/games/tense-detective/types/tense';
import { initialRound, reduceRound } from '../../../../src/games/tense-detective/utils/round';

const item = (pos: number, meaning = true): TenseItem => ({ pos, lesson: 1, situation: `situation ${pos}`, options: ['A', 'B'], meaning });
const start = (meaning = true): TenseStart => ({ run: 'r1', lesson: 1, total: 10, item: item(1, meaning) });
const reply = (over = false): SentenceReply => ({
  correct: true,
  mark: 'r',
  answer: 'A',
  tense: 'present-simple',
  whyEn: 'why',
  whyUk: 'чому',
  right: 1,
  over,
  next: over ? null : item(2),
  counted: false,
  points: 0,
});
const playing = (meaning = true): RoundState => reduceRound(initialRound, { type: 'loaded', start: start(meaning) });

describe('the round reducer', () => {
  it('opens a lesson, goes back, loads and plays a situation through', () => {
    expect(reduceRound(initialRound, { type: 'open', lesson: 3 })).toEqual(expect.objectContaining({ phase: 'lesson', lesson: 3 }));
    expect(reduceRound(playing(), { type: 'close' })).toBe(initialRound);
    expect(reduceRound(initialRound, { type: 'loading', lesson: 0 })).toEqual(expect.objectContaining({ phase: 'loading', lesson: 0 }));

    let state = playing();
    // No sentence before the meaning.
    expect(reduceRound(state, { type: 'checking', picked: 'A' })).toBe(state);
    state = reduceRound(state, { type: 'meaningChecking', tense: 'present-simple' });
    expect(state).toEqual(expect.objectContaining({ meaningPicked: 'present-simple', checking: true }));
    // One meaning only.
    expect(reduceRound(state, { type: 'meaningChecking', tense: 'present-continuous' })).toBe(state);
    state = reduceRound(state, { type: 'meaningReplied', reply: { correct: true, tense: 'present-simple' } });
    expect(state.meaning).toEqual({ correct: true, tense: 'present-simple' });
    // A late second reply changes nothing.
    expect(reduceRound(state, { type: 'meaningReplied', reply: { correct: false, tense: 'present-continuous' } }).meaning).toEqual(state.meaning);
    // Next does nothing before the answer.
    expect(reduceRound(state, { type: 'next' })).toBe(state);
    state = reduceRound(state, { type: 'checking', picked: 'A' });
    expect(reduceRound(state, { type: 'checking', picked: 'B' })).toBe(state);
    state = reduceRound(state, { type: 'replied', reply: reply() });
    expect(state.answered).toEqual([expect.objectContaining({ situation: 'situation 1', picked: 'A', mark: 'r' })]);
    // A second reply is dropped.
    expect(reduceRound(state, { type: 'replied', reply: reply() }).answered).toHaveLength(1);
    state = reduceRound(state, { type: 'next' });
    expect(state).toEqual(expect.objectContaining({ item: item(2), meaning: null, picked: null, reply: null }));
  });

  it('finishes after the last situation, ends early or fails', () => {
    let state = reduceRound(playing(false), { type: 'checking', picked: 'A' });
    // No meaning question in the mixed round: the meaning actions change nothing.
    expect(reduceRound(playing(false), { type: 'meaningChecking', tense: 'will' }).meaningPicked).toBeNull();
    expect(reduceRound(playing(false), { type: 'meaningReplied', reply: { correct: true, tense: 'will' } }).meaning).toBeNull();
    state = reduceRound(state, { type: 'replied', reply: reply(true) });
    expect(reduceRound(state, { type: 'next' }).phase).toBe('finished');
    expect(reduceRound(playing(), { type: 'ended' })).toEqual(expect.objectContaining({ phase: 'finished', ended: true }));
    expect(reduceRound(playing(), { type: 'failed' }).phase).toBe('failed');
    // A reply after a failure, or with nothing picked, is dropped.
    expect(reduceRound(playing(), { type: 'replied', reply: reply() }).reply).toBeNull();
  });
});
