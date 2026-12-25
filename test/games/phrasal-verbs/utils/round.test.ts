import type { PhrasalReply, RoundState } from '../../../../src/games/phrasal-verbs/types/phrasal';
import { initialRound, reduceRound } from '../../../../src/games/phrasal-verbs/utils/round';

const item = { pos: 1, sentence: 'I give ___ smoking.', options: ['in', 'up', 'off', 'out'] };
const reply: PhrasalReply = {
  correct: true,
  answer: 'up',
  phrase: 'give up',
  meaning: 'Stop.',
  uk: 'кинути',
  right: 1,
  over: false,
  next: { ...item, pos: 2, sentence: 'Look ___ the board.' },
  counted: false,
  points: 0,
};
const playing: RoundState = reduceRound(initialRound, { type: 'loaded', start: { run: 'r', total: 10, item } });

describe('a round’s state', () => {
  it('takes one pick per sentence and one reply', () => {
    const picked = reduceRound(playing, { type: 'checking', picked: 'up' });
    expect(reduceRound(picked, { type: 'checking', picked: 'in' }).picked).toBe('up');
    const answered = reduceRound(picked, { type: 'replied', reply });
    expect(answered.answered).toEqual([{ sentence: item.sentence, picked: 'up', answer: 'up', correct: true, phrase: 'give up', meaning: 'Stop.', uk: 'кинути' }]);
    expect(reduceRound(answered, { type: 'replied', reply }).answered).toHaveLength(1);
    // A reply with no pick (it can't come) changes nothing but the checking flag.
    expect(reduceRound(playing, { type: 'replied', reply }).answered).toHaveLength(0);
  });

  it('goes on only after an answer, and ends after the last', () => {
    expect(reduceRound(playing, { type: 'next' })).toBe(playing);
    const answered = reduceRound(reduceRound(playing, { type: 'checking', picked: 'up' }), { type: 'replied', reply });
    expect(reduceRound(answered, { type: 'next' })).toMatchObject({ item: reply.next, picked: null, reply: null });
    const last = reduceRound(reduceRound(playing, { type: 'checking', picked: 'up' }), { type: 'replied', reply: { ...reply, over: true, next: null } });
    expect(reduceRound(last, { type: 'next' }).phase).toBe('finished');
  });

  it('fails, ends early and loads again', () => {
    expect(reduceRound({ ...playing, checking: true }, { type: 'failed' })).toMatchObject({ phase: 'failed', checking: false });
    expect(reduceRound(playing, { type: 'ended' })).toMatchObject({ phase: 'finished', ended: true });
    expect(reduceRound(playing, { type: 'loading' })).toEqual({ ...initialRound, phase: 'loading' });
  });
});
