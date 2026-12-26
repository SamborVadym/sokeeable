import type { GuessReply, RoundState } from '../../../../src/games/word-groups/types/groups';
import { initialRound, reduceRound } from '../../../../src/games/word-groups/utils/round';

const playing: RoundState = reduceRound(initialRound, { type: 'loaded', start: { run: 'r', size: 3, words: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'], tries: 4 } });
const reply = (over: Partial<GuessReply>): GuessReply => ({ verdict: 'wrong', group: null, tries: 3, over: false, rest: [], counted: false, points: 0, ...over });

describe('the round', () => {
  it('picks up to the size, unpicks, clears and shuffles', () => {
    let state = reduceRound(playing, { type: 'toggle', word: 'a' });
    state = reduceRound(state, { type: 'toggle', word: 'b' });
    state = reduceRound(state, { type: 'toggle', word: 'c' });
    expect(reduceRound(state, { type: 'toggle', word: 'd' }).selected).toEqual(['a', 'b', 'c']);
    expect(reduceRound(state, { type: 'toggle', word: 'b' }).selected).toEqual(['a', 'c']);
    expect(reduceRound(state, { type: 'toggle', word: 'zzz' })).toBe(state);
    expect(reduceRound(state, { type: 'clear' }).selected).toEqual([]);
    expect(reduceRound({ ...state, checking: true }, { type: 'clear' }).selected).toHaveLength(3);
    expect(reduceRound(state, { type: 'shuffle', random: () => 0 }).words).toHaveLength(9);
    expect(reduceRound({ ...state, over: true }, { type: 'shuffle', random: () => 0 }).words).toBe(state.words);
  });

  it('takes a found group off the board, keeps a wrong guess picked and shakes, and ends', () => {
    let state = reduceRound({ ...playing, selected: ['a', 'b', 'c'] }, { type: 'checking' });
    state = reduceRound(state, { type: 'replied', reply: reply({ verdict: 'right', group: { title: 'T', uk: 'У', words: ['a', 'b', 'c'] }, tries: 4 }) });
    expect(state).toMatchObject({ words: ['d', 'e', 'f', 'g', 'h', 'i'], selected: [], mistakes: 0, motion: null, last: 'right' });
    state = reduceRound({ ...state, selected: ['d', 'e', 'g'] }, { type: 'replied', reply: reply({ verdict: 'near' }) });
    expect(state).toMatchObject({ selected: ['d', 'e', 'g'], mistakes: 1, tries: 3, motion: 'shake' });
    expect(reduceRound(state, { type: 'motion', motion: null }).motion).toBeNull();
    expect(reduceRound(state, { type: 'finish' })).toBe(state);
    state = reduceRound(state, { type: 'replied', reply: reply({ tries: 0, over: true, rest: [{ title: 'X', uk: 'Х', words: ['d', 'e', 'f'] }, { title: 'Y', uk: 'Й', words: ['g', 'h', 'i'] }] }) });
    expect(state).toMatchObject({ over: true, words: [], selected: [], missed: [{ title: 'X' }, { title: 'Y' }] });
    expect(reduceRound(state, { type: 'toggle', word: 'd' })).toBe(state);
    expect(reduceRound(state, { type: 'replied', reply: reply({}) }).mistakes).toBe(state.mistakes);
    expect(reduceRound(state, { type: 'finish' }).phase).toBe('finished');
  });

  it('gathers the picked words in the top row, in the order picked, before the group leaves', () => {
    const state = reduceRound({ ...playing, selected: ['e', 'a', 'i'] }, { type: 'gather' });
    expect(state).toMatchObject({ words: ['e', 'a', 'i', 'b', 'c', 'd', 'f', 'g', 'h'], motion: 'gather' });
  });

  it('starts loading at the size it had, fails and ends', () => {
    expect(reduceRound(playing, { type: 'loading' })).toMatchObject({ phase: 'loading', size: 3, words: [] });
    expect(reduceRound(playing, { type: 'failed' }).phase).toBe('failed');
    expect(reduceRound(playing, { type: 'ended' })).toMatchObject({ phase: 'finished', ended: true });
  });
});
