import { act, renderHook, waitFor } from '@testing-library/react';
import type { ChangeEvent, FormEvent } from 'react';
import { useGame } from '../../../../src/games/word-builder/hooks/useGame';
import type { CheckedReply, CheckedResult, CheckedSource, CheckedStart } from '../../../../src/games/word-builder/types/checked';

const START: CheckedStart = {
  session: 's-1',
  bigWord: 'trouble',
  possible: 3,
  minutes: 3,
  minLength: 3,
  secondsLeft: 170,
  found: [],
  day: '2026-12-16',
  number: 1,
  counted: true,
};
const RESULT: CheckedResult = { session: 's-1', found: ['rot'], answers: ['blue', 'rot', 'tub'], translations: {}, day: '2026-12-16', number: 1, counted: true };

const change = (value: string) => ({ target: { value } }) as ChangeEvent<HTMLInputElement>;
const submit = { preventDefault: jest.fn() } as unknown as FormEvent;

const source = (start: CheckedStart | null = START, replies: Record<string, CheckedReply> = { rot: 'ok' }) =>
  ({
    startDaily: jest.fn(async () => start),
    startDuel: jest.fn(async () => (start ? { ...start, day: null, number: null, counted: false } : null)),
    startClass: jest.fn(async () => (start ? { ...start, day: null, number: null, counted: false } : null)),
    submit: jest.fn(async (_session: string, word: string) => replies[word] ?? 'not_word'),
    finish: jest.fn(async () => RESULT),
  }) satisfies CheckedSource;

const setup = (checked: CheckedSource) =>
  renderHook(() =>
    useGame({ dictionary: new Set(['tea']), bigWords: ['teacher'], durationSeconds: 60, minLength: 5, checked, now: () => new Date(2026, 11, 16) }),
  );

const type = async (result: { current: ReturnType<typeof useGame> }, word: string) => {
  act(() => result.current.handleChange(change(word)));
  await act(async () => result.current.handleSubmit(submit));
};

describe('useGame: the daily challenge, checked by the database', () => {
  it('plays with the challenge’s own rules and asks the database about each word', async () => {
    const checked = source(START, { rot: 'ok', tub: 'duplicate', xyz: 'too_fast', bro: 'time_up' });
    const { result } = setup(checked);
    act(() => result.current.startDaily());
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    expect(result.current).toMatchObject({ bigWord: 'trouble', minLength: 3, checked: true, minutes: 3, total: 3, remaining: 170, dailyDate: '2026-12-16' });

    await type(result, 'rot');
    expect(result.current.words).toEqual(['rot']);
    await type(result, 'blue');
    expect(result.current.error).toBe('not-a-word');
    await type(result, 'tub');
    expect(result.current.error).toBe('duplicate');
    await type(result, 'ro');
    expect(result.current.error).toBe('too-short');
    expect(checked.submit).not.toHaveBeenCalledWith('s-1', 'ro');
    await type(result, 'bro');
    expect(result.current.words).toEqual(['rot']);

    act(() => result.current.endNow());
    await waitFor(() => expect(result.current.challenge).toEqual({ number: 1, counted: true, day: '2026-12-16' }));
    expect(checked.finish).toHaveBeenCalledWith('s-1');
    expect(result.current.possible).toEqual(['blue', 'rot', 'tub']);
    expect(result.current.checkedRound).toEqual(RESULT);

    act(() => result.current.reset());
    expect(result.current.checked).toBe(false);
    expect(result.current.challenge).toBeNull();
  });

  it('asks again when the round could not be finished (no connection), and stops after leaving', async () => {
    jest.useFakeTimers();
    try {
      const checked = source();
      checked.finish.mockResolvedValueOnce(null as unknown as CheckedResult).mockResolvedValueOnce(RESULT);
      const { result, unmount } = setup(checked);
      act(() => result.current.startDaily());
      await act(async () => {
        await Promise.resolve();
      });
      await waitFor(() => expect(result.current.phase).toBe('playing'));
      act(() => result.current.endNow());
      await act(async () => {
        await Promise.resolve();
      });
      expect(checked.finish).toHaveBeenCalledTimes(1);
      expect(result.current.checkedRound).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(2000);
        await Promise.resolve();
      });
      expect(checked.finish).toHaveBeenCalledTimes(2);
      expect(result.current.checkedRound).toEqual(RESULT);

      const quiet = source();
      quiet.finish.mockResolvedValue(null as unknown as CheckedResult);
      const second = setup(quiet);
      act(() => second.result.current.startDaily());
      await act(async () => {
        await Promise.resolve();
      });
      await waitFor(() => expect(second.result.current.phase).toBe('playing'));
      act(() => second.result.current.endNow());
      await act(async () => {
        await Promise.resolve();
      });
      second.unmount();
      await act(async () => {
        jest.advanceTimersByTime(10000);
        await Promise.resolve();
      });
      expect(quiet.finish).toHaveBeenCalledTimes(1);
      unmount();
    } finally {
      jest.useRealTimers();
    }
  });

  it('picks up an attempt that was already running, with its words', async () => {
    const { result } = setup(source({ ...START, found: ['rot', 'tub'] }));
    act(() => result.current.startDaily());
    await waitFor(() => expect(result.current.words).toEqual(['tub', 'rot']));
  });

  it('plays a plain daily round when the challenge can’t start', async () => {
    const { result } = setup(source(null));
    act(() => result.current.startDaily());
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    expect(result.current).toMatchObject({ bigWord: 'teacher', checked: false, minLength: 3, minutes: 3, dailyDate: '2026-12-16' });
  });

  it('keeps normal rounds as they are', () => {
    const checked = source();
    const { result } = setup(checked);
    act(() => result.current.start());
    expect(result.current).toMatchObject({ bigWord: 'teacher', checked: false, minutes: 1 });
    expect(checked.startDaily).not.toHaveBeenCalled();
  });
});
