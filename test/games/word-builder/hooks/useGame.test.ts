import { act, renderHook, waitFor } from '@testing-library/react';
import type { ChangeEvent, FormEvent } from 'react';
import { useGame } from '../../../../src/games/word-builder/hooks/useGame';

const dictionary = new Set(['tea', 'ear', 'heart']);
const options = { dictionary, bigWords: ['teacher'], durationSeconds: 5 };

const change = (value: string) => ({ target: { value } }) as ChangeEvent<HTMLInputElement>;
const submit = { preventDefault: jest.fn() } as unknown as FormEvent;

describe('useGame', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts idle', () => {
    const { result } = renderHook(() => useGame(options));
    expect(result.current.phase).toBe('idle');
    expect(result.current.remaining).toBe(5);
  });

  it('plays a round: accepts, rejects, then finishes when time runs out', () => {
    const { result } = renderHook(() => useGame(options));
    act(() => result.current.start());
    expect(result.current.phase).toBe('playing');
    expect(result.current.bigWord).toBe('teacher');

    act(() => result.current.handleChange(change('TEA')));
    expect(result.current.input).toBe('tea');
    act(() => result.current.handleSubmit(submit));
    expect(result.current.words).toEqual(['tea']);
    expect(result.current.input).toBe('');

    act(() => result.current.handleChange(change('tea')));
    act(() => result.current.handleSubmit(submit));
    expect(result.current.error).toBe('duplicate');
    act(() => result.current.handleChange(change('t')));
    expect(result.current.error).toBeNull();

    act(() => jest.advanceTimersByTime(5000));
    expect(result.current.phase).toBe('finished');
    expect(result.current.words).toEqual(['tea']);
  });

  it('deals every big word once before any comes back, oldest first', () => {
    const { result } = renderHook(() => useGame({ ...options, bigWords: ['teacher', 'kitchen', 'quarter'] }));
    const dealt: string[] = [];
    for (let round = 0; round < 4; round += 1) {
      act(() => result.current.start());
      dealt.push(result.current.bigWord);
    }
    expect(new Set(dealt.slice(0, 3)).size).toBe(3);
    expect(dealt[3]).toBe(dealt[0]);
    expect(JSON.parse(sessionStorage.getItem('word-builder:recent') as string)).toEqual([dealt[1], dealt[2], dealt[3]]);
  });

  it('tells the player when characters other than a-z were typed', () => {
    const { result } = renderHook(() => useGame(options));
    act(() => result.current.start());
    act(() => result.current.handleChange(change('кфкє')));
    expect(result.current.input).toBe('');
    expect(result.current.error).toBe('non-english');
    act(() => result.current.handleChange(change('r')));
    expect(result.current.error).toBeNull();
  });

  describe('online fallback', () => {
    // "tear" is buildable from "teacher" but missing from this tiny offline list.
    const type = (result: { current: ReturnType<typeof useGame> }, word: string) => {
      act(() => result.current.handleChange(change(word)));
      act(() => result.current.handleSubmit(submit));
    };

    it('accepts a word the online dictionary knows, without blocking the game', async () => {
      jest.useRealTimers();
      let resolve: (value: 'found') => void = () => {};
      const lookup = jest.fn(() => new Promise<'found'>((r) => (resolve = r)));
      const { result } = renderHook(() => useGame({ ...options, lookup }));
      act(() => result.current.start());
      type(result, 'tear');
      expect(lookup).toHaveBeenCalledWith('tear');
      expect(result.current.checking).toBe(true);
      type(result, 'tea'); // keeps working while the lookup is pending
      expect(result.current.words).toEqual(['tea']);
      await act(async () => resolve('found'));
      expect(result.current.checking).toBe(false);
      expect(result.current.words).toEqual(['tear', 'tea']);
    });

    it('rejects a word the online dictionary does not know', async () => {
      const lookup = jest.fn(() => Promise.resolve('missing' as const));
      const { result } = renderHook(() => useGame({ ...options, lookup }));
      act(() => result.current.start());
      type(result, 'tear');
      await waitFor(() => expect(result.current.error).toBe('not-a-word'));
    });

    it('rejects with a short message when the lookup is unavailable', async () => {
      const lookup = jest.fn(() => Promise.resolve('unavailable' as const));
      const { result } = renderHook(() => useGame({ ...options, lookup }));
      act(() => result.current.start());
      type(result, 'tear');
      await waitFor(() => expect(result.current.error).toBe('check-failed'));
      expect(result.current.words).toEqual([]);
    });

    it('treats a lookup that throws as unavailable instead of waiting forever', async () => {
      const lookup = jest.fn(() => Promise.reject(new Error('chunk failed to load')));
      const { result } = renderHook(() => useGame({ ...options, lookup }));
      act(() => result.current.start());
      type(result, 'tear');
      await waitFor(() => expect(result.current.error).toBe('check-failed'));
      expect(result.current.checking).toBe(false);
      expect(result.current.words).toEqual([]);
    });

    it('does not check the same word again while its first check is pending', async () => {
      jest.useRealTimers();
      let resolve: (value: 'found') => void = () => {};
      const lookup = jest.fn(() => new Promise<'found'>((r) => (resolve = r)));
      const { result } = renderHook(() => useGame({ ...options, lookup }));
      act(() => result.current.start());
      type(result, 'tear');
      type(result, 'tear');
      expect(lookup).toHaveBeenCalledTimes(1);
      await act(async () => resolve('found'));
      expect(result.current.words).toEqual(['tear']);
      expect(result.current.error).toBeNull();
    });

    it('never goes online for other rule violations', () => {
      const lookup = jest.fn();
      const { result } = renderHook(() => useGame({ ...options, lookup }));
      act(() => result.current.start());
      type(result, 'xyz');
      type(result, 'at');
      expect(lookup).not.toHaveBeenCalled();
      expect(result.current.error).toBe('too-short');
    });
  });

  it('starts the daily word, the same for the whole day', () => {
    const bigWords = ['teacher', 'chapter', 'traveler'];
    const now = () => new Date(2026, 11, 14, 8);
    const { result } = renderHook(() => useGame({ ...options, bigWords, now }));
    act(() => result.current.startDaily());
    expect(result.current.daily).toBe(true);
    const word = result.current.bigWord;
    expect(bigWords).toContain(word);
    act(() => result.current.reset());
    expect(result.current.daily).toBe(false);
    act(() => result.current.startDaily());
    expect(result.current.bigWord).toBe(word);
    act(() => result.current.start());
    expect(result.current.daily).toBe(false);
  });

  it('plays the daily word by the same rules for everyone, whatever the player’s settings', () => {
    const { result } = renderHook(() => useGame({ ...options, durationSeconds: 60, minLength: 5 }));
    act(() => result.current.startDaily());
    expect(result.current).toMatchObject({ minLength: 3, minutes: 3, remaining: 180 });
    act(() => result.current.reset());
    act(() => result.current.start());
    expect(result.current).toMatchObject({ minLength: 5, minutes: 1, remaining: 60 });
  });

  it('keeps the day the daily round was started on', () => {
    let current = new Date(2026, 11, 14, 23, 59);
    const { result } = renderHook(() => useGame({ ...options, now: () => current }));
    act(() => result.current.startDaily());
    current = new Date(2026, 11, 15, 0, 2);
    expect(result.current.dailyDate).toBe('2026-12-14');
    act(() => result.current.reset());
    expect(result.current.dailyDate).toBeNull();
  });

  describe('tapping letter tiles', () => {
    it('builds a word from taps and submits it', () => {
      const { result } = renderHook(() => useGame(options));
      act(() => result.current.start());
      // teacher: t0 e1 a2 c3 h4 e5 r6
      act(() => result.current.tap(0));
      act(() => result.current.tap(5));
      act(() => result.current.tap(2));
      expect(result.current.input).toBe('tea');
      expect(result.current.picked).toEqual([0, 5, 2]);
      act(() => result.current.tap(0));
      expect(result.current.input).toBe('tea');
      act(() => result.current.handleSubmit(submit));
      expect(result.current.words).toEqual(['tea']);
      expect(result.current.picked).toEqual([]);
    });

    it('keeps every letter of quick taps that land in one render', () => {
      const { result } = renderHook(() => useGame(options));
      act(() => result.current.start());
      act(() => {
        result.current.tap(0);
        result.current.tap(1);
        result.current.tap(0);
      });
      expect(result.current.input).toBe('te');
      expect(result.current.picked).toEqual([0, 1]);
    });

    it('clears an error when a tile is tapped', () => {
      const { result } = renderHook(() => useGame(options));
      act(() => result.current.start());
      act(() => result.current.handleChange(change('x')));
      act(() => result.current.handleChange(change('xy!')));
      expect(result.current.error).toBe('non-english');
      act(() => result.current.clear());
      act(() => result.current.handleChange(change('я')));
      expect(result.current.error).toBe('non-english');
      act(() => result.current.tap(1));
      expect(result.current.error).toBeNull();
    });

    it('deletes the last letter and clears the input', () => {
      const { result } = renderHook(() => useGame(options));
      act(() => result.current.start());
      act(() => result.current.tap(1));
      act(() => result.current.tap(5));
      act(() => result.current.backspace());
      expect(result.current.input).toBe('e');
      expect(result.current.picked).toEqual([1]);
      act(() => result.current.handleChange(change('et')));
      expect(result.current.picked).toEqual([1]);
      act(() => result.current.clear());
      expect(result.current.input).toBe('');
      expect(result.current.picked).toEqual([]);
    });
  });

  it('reports accepted and rejected words and the end of the round', () => {
    const onFeedback = jest.fn();
    const { result } = renderHook(() => useGame({ ...options, onFeedback }));
    act(() => result.current.start());
    act(() => result.current.handleChange(change('tea')));
    act(() => result.current.handleSubmit(submit));
    act(() => result.current.handleChange(change('tea')));
    act(() => result.current.handleSubmit(submit));
    act(() => jest.advanceTimersByTime(5000));
    expect(onFeedback.mock.calls.map(([kind]) => kind)).toEqual(['accept', 'reject', 'finish']);
  });

  it('ends the round early after a confirm', () => {
    const { result } = renderHook(() => useGame(options));
    act(() => result.current.start());
    act(() => result.current.askEnd());
    expect(result.current.confirmingEnd).toBe(true);
    act(() => result.current.cancelEnd());
    expect(result.current.confirmingEnd).toBe(false);
    expect(result.current.phase).toBe('playing');
    act(() => result.current.askEnd());
    act(() => result.current.endNow());
    expect(result.current.phase).toBe('finished');
    expect(result.current.confirmingEnd).toBe(false);
    expect(result.current.endedEarly).toBe(true);
    act(() => result.current.reset());
    expect(result.current.endedEarly).toBe(false);
  });

  it('ignores an empty submit', () => {
    const { result } = renderHook(() => useGame(options));
    act(() => result.current.start());
    act(() => result.current.handleSubmit(submit));
    expect(result.current.error).toBeNull();
    expect(result.current.words).toEqual([]);
  });

  it('resets back to idle', () => {
    const { result } = renderHook(() => useGame(options));
    act(() => result.current.start());
    act(() => result.current.handleChange(change('te')));
    act(() => result.current.reset());
    expect(result.current.phase).toBe('idle');
    expect(result.current.input).toBe('');
  });

  it('plays again at once with a new random big word', () => {
    const bigWords = ['teacher', 'chapter'];
    const random = jest.fn().mockReturnValueOnce(0).mockReturnValueOnce(0.9);
    const { result } = renderHook(() => useGame({ ...options, bigWords, random }));
    act(() => result.current.start());
    expect(result.current.bigWord).toBe('teacher');
    act(() => jest.advanceTimersByTime(5000));
    expect(result.current.phase).toBe('finished');
    act(() => result.current.playAgain());
    expect(result.current.phase).toBe('playing');
    expect(result.current.bigWord).toBe('chapter');
    expect(result.current.words).toEqual([]);
  });

  it('starts a plain round at once after the daily word, which can be played once', () => {
    const now = () => new Date(2026, 11, 14, 8);
    const { result } = renderHook(() => useGame({ ...options, now }));
    act(() => result.current.startDaily());
    expect(result.current.newRound).toBe(true);
    act(() => jest.advanceTimersByTime(5000));
    act(() => result.current.playAgain());
    expect(result.current.phase).toBe('playing');
    expect(result.current.daily).toBe(false);
    expect(result.current.newRound).toBe(false);
  });

  it('uses the defaults when options are omitted', () => {
    const { result } = renderHook(() => useGame({ dictionary }));
    expect(result.current.remaining).toBe(180);
    act(() => result.current.start());
    expect(result.current.bigWord).toMatch(/^[a-z]{7,9}$/);
    act(() => result.current.startDaily());
    expect(result.current.bigWord).toMatch(/^[a-z]{7,9}$/);
  });
});
