import type { RoundState, VerbReply } from '../../../../src/games/irregular-verbs/types/verbs';
import { initialRound, reduceRound, VERB_SECONDS } from '../../../../src/games/irregular-verbs/utils/round';

const item = { pos: 1, base: 'go', meaning: 'To move.', translation: 'іти' };
const reply: VerbReply = { mark: 'r', pastRight: true, participleRight: true, past: ['went'], participle: ['gone'], right: 1, over: false, counted: false, points: 0 };
const playing: RoundState = reduceRound(initialRound, { type: 'loaded', start: { run: 'r', total: 10, item }, now: 1000 });

describe('a round’s state', () => {
  it('starts a verb with its clock', () => {
    expect(playing).toMatchObject({ phase: 'playing', item, deadline: 1000 + VERB_SECONDS * 1000 });
  });

  it('keeps what was typed, cut to a length, and not after the answer or without a verb', () => {
    const typed = reduceRound(reduceRound(playing, { type: 'type', field: 'past', text: 'went' }), { type: 'type', field: 'participle', text: 'x'.repeat(90) });
    expect(typed.typedPast).toBe('went');
    expect(typed.typedParticiple).toHaveLength(40);
    const answered = reduceRound(typed, { type: 'replied', reply });
    expect(reduceRound(answered, { type: 'type', field: 'past', text: 'go' })).toBe(answered);
    expect(reduceRound({ ...playing, item: null }, { type: 'type', field: 'past', text: 'go' }).typedPast).toBe('');
    expect(reduceRound(playing, { type: 'empty' }).empty).toBe(true);
  });

  it('records an answer once, keeps the clock where it stopped, then moves on to the next verb', () => {
    const answered = reduceRound(reduceRound(playing, { type: 'checking' }), { type: 'replied', reply });
    expect(answered).toMatchObject({ checking: false, reply, deadline: playing.deadline });
    expect(answered.answered).toHaveLength(1);
    expect(reduceRound(answered, { type: 'replied', reply }).answered).toHaveLength(1);
    expect(reduceRound(answered, { type: 'finish' })).toBe(answered);
    const advancing = reduceRound(answered, { type: 'advancing' });
    expect(advancing).toMatchObject({ item: null, reply: null, deadline: null, typedPast: '' });
    expect(reduceRound(playing, { type: 'advancing' })).toBe(playing);
    const next = { ...item, pos: 2, base: 'see' };
    expect(reduceRound(advancing, { type: 'shown', item: next, now: 5000 })).toMatchObject({ item: next, deadline: 5000 + VERB_SECONDS * 1000 });
    expect(reduceRound(playing, { type: 'shown', item: next, now: 5000 })).toBe(playing);
  });

  it('finishes after the last answer, fails, and ends early', () => {
    const last = reduceRound(playing, { type: 'replied', reply: { ...reply, over: true } });
    expect(reduceRound(last, { type: 'advancing' })).toBe(last);
    expect(reduceRound(last, { type: 'finish' }).phase).toBe('finished');
    expect(reduceRound(playing, { type: 'failed' })).toMatchObject({ phase: 'failed', deadline: null });
    expect(reduceRound(playing, { type: 'ended' })).toMatchObject({ phase: 'finished', ended: true });
    expect(reduceRound(playing, { type: 'loading' })).toMatchObject({ phase: 'loading', item: null });
  });
});
