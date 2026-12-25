import type { ChangeEvent, ClipboardEvent, KeyboardEvent, ReactNode } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';
import { useAppStore } from '../../../../src/store/appStore';
import { TICK_MS, useTypingTest } from '../../../../src/games/typing-speed-test/hooks/useTypingTest';
import { COUNTDOWN_MS } from '../../../../src/games/typing-speed-test/utils/session';
import { SETTINGS_KEY } from '../../../../src/games/typing-speed-test/utils/settings';

const change = (value: string) => ({ target: { value } }) as ChangeEvent<HTMLInputElement>;

const typeText = (result: { current: ReturnType<typeof useTypingTest> }, value: string) => {
  act(() => result.current.onChange(change(value)));
};

/** Presses Start and lets the 3-second countdown run out, so typing begins. */
const startTest = (result: { current: ReturnType<typeof useTypingTest> }) => {
  act(() => result.current.start());
  act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
};

describe('useTypingTest', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(1_000_000);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts idle with default settings', () => {
    const { result } = renderHook(() => useTypingTest());

    expect(result.current.status).toBe('idle');
    expect(result.current.settings).toEqual({ duration: 60, variant: 'paragraphs', stopOnError: true });
    expect(result.current.remainingSeconds).toBe(60);
    expect(result.current.text.length).toBeGreaterThan(100);
  });

  it('runs, counts down and finishes when time is up', () => {
    const { result } = renderHook(() => useTypingTest());
    const text = result.current.text;

    startTest(result);
    typeText(result, text.slice(0, 5));
    expect(result.current.status).toBe('running');

    act(() => jest.advanceTimersByTime(10_000));
    expect(result.current.remainingSeconds).toBe(50);
    expect(result.current.stats.wpm).toBe(6);

    act(() => jest.advanceTimersByTime(50_000 + TICK_MS));
    expect(result.current.status).toBe('finished');
    expect(result.current.history).toHaveLength(1);
    expect(result.current.history[0]).toMatchObject({ wpm: 1, accuracy: 100, duration: 60 });
  });

  it('remembers the paragraph typed, so the next texts open with another one', () => {
    const { result } = renderHook(() => useTypingTest());
    const opening = result.current.text.slice(0, 40);
    startTest(result);
    typeText(result, result.current.text.slice(0, 5));
    act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
    expect(JSON.parse(sessionStorage.getItem('typing-speed-test:recent') as string)).toHaveLength(1);

    for (let test = 0; test < 5; test += 1) {
      act(() => result.current.playAgain());
      expect(result.current.text.startsWith(opening)).toBe(false);
      act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
      typeText(result, result.current.text.slice(0, 5));
      act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
    }
    expect(JSON.parse(sessionStorage.getItem('typing-speed-test:recent') as string)).toHaveLength(6);
  });

  it('finishes early when the whole text is typed and records once', () => {
    const { result, rerender } = renderHook(() => useTypingTest());

    startTest(result);
    typeText(result, result.current.text);
    expect(result.current.status).toBe('finished');
    rerender();
    expect(result.current.history).toHaveLength(1);
  });

  it('restarts with the same text or a new one', () => {
    const random = jest.spyOn(Math, 'random');
    random.mockReturnValue(0.1);
    const { result } = renderHook(() => useTypingTest());
    const text = result.current.text;

    typeText(result, 'x');
    act(() => result.current.restart());
    expect(result.current.status).toBe('idle');
    expect(result.current.typed).toBe('');
    expect(result.current.text).toBe(text);

    random.mockReturnValue(0.9);
    act(() => result.current.newText());
    expect(result.current.text).not.toBe(text);
    random.mockRestore();
  });

  it('changes duration and text variant and keeps them in sessionStorage', () => {
    const { result } = renderHook(() => useTypingTest());

    typeText(result, 'x');
    act(() => result.current.selectDuration(45));
    expect(result.current.status).toBe('idle');
    expect(result.current.remainingSeconds).toBe(45);

    act(() => result.current.selectVariant('paragraphs'));
    expect(result.current.settings).toEqual({
      duration: 45,
      variant: 'paragraphs',
      stopOnError: true,
    });
    expect(result.current.paragraphStarts.length).toBeGreaterThan(0);
    expect(result.current.text).toMatch(/^[A-Z]/);
    expect(JSON.parse(sessionStorage.getItem(SETTINGS_KEY) ?? '{}')).toEqual({
      duration: 45,
      variant: 'paragraphs',
      stopOnError: true,
    });
  });

  it('stops on a wrong letter, or lets you go on when the option is off', () => {
    const { result } = renderHook(() => useTypingTest());
    const text = result.current.text;
    const wrong = text[1] === 'x' ? 'y' : 'x';

    startTest(result);
    typeText(result, `${text[0]}${wrong}`);
    expect(result.current.typed).toBe(text[0]);
    expect(result.current.hasError).toBe(true);
    expect(result.current.stats.accuracy).toBe(50);

    typeText(result, text.slice(0, 2));
    expect(result.current.typed).toBe(text.slice(0, 2));
    expect(result.current.hasError).toBe(false);

    act(() => result.current.toggleStopOnError());
    expect(result.current.settings.stopOnError).toBe(false);
    expect(result.current.status).toBe('idle');

    startTest(result);
    typeText(result, `${text[0]}${wrong}`);
    expect(result.current.typed).toBe(`${text[0]}${wrong}`);
    expect(result.current.hasError).toBe(false);
  });

  it('blocks cursor keys and paste', () => {
    const { result } = renderHook(() => useTypingTest());
    const arrow = { key: 'ArrowLeft', preventDefault: jest.fn() };
    const letter = { key: 'a', preventDefault: jest.fn() };
    const paste = { preventDefault: jest.fn() };

    result.current.onKeyDown(arrow as unknown as KeyboardEvent<HTMLInputElement>);
    result.current.onKeyDown(letter as unknown as KeyboardEvent<HTMLInputElement>);
    result.current.onPaste(paste as unknown as ClipboardEvent<HTMLInputElement>);

    expect(arrow.preventDefault).toHaveBeenCalled();
    expect(letter.preventDefault).not.toHaveBeenCalled();
    expect(paste.preventDefault).toHaveBeenCalled();
  });

  it('practises the missed words without saving the result, until a new text', () => {
    const { result } = renderHook(() => useTypingTest());
    act(() => result.current.toggleStopOnError());
    startTest(result);
    const text = result.current.text;
    const firstWord = text.split(' ')[0] as string;
    const wrong = text[0] === 'x' ? 'y' : 'x';

    typeText(result, `${wrong}${text.slice(1)}`);
    expect(result.current.status).toBe('finished');
    expect(result.current.history).toHaveLength(1);
    expect(result.current.missedWords).toEqual([{ word: firstWord, count: 1 }]);
    expect(result.current.missedKeys).toEqual([{ key: (text[0] as string).toLowerCase(), count: 1 }]);

    act(() => result.current.practiceMissedWords());
    expect(result.current.isPractice).toBe(true);
    // The practice text's countdown starts at once, with no Start button in between.
    expect(result.current.status).toBe('countdown');
    expect(new Set(result.current.text.split(' '))).toEqual(new Set([firstWord]));

    act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
    expect(result.current.status).toBe('running');
    typeText(result, result.current.text);
    expect(result.current.status).toBe('finished');
    expect(result.current.history).toHaveLength(1);
    expect(result.current.lastResult).toBeNull();
    expect(result.current.isNewBest).toBe(false);

    act(() => result.current.restart());
    expect(result.current.isPractice).toBe(true);

    act(() => result.current.newText());
    expect(result.current.isPractice).toBe(false);

    act(() => result.current.practiceMissedWords());
    act(() => result.current.selectVariant('punctuation'));
    expect(result.current.isPractice).toBe(false);
  });

  it('plays again at once: a new text whose countdown starts right away, leaving practice', () => {
    const { result } = renderHook(() => useTypingTest());
    startTest(result);
    const first = result.current.text;
    act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
    expect(result.current.status).toBe('finished');

    act(() => result.current.practiceMissedWords());
    act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
    act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
    expect(result.current.status).toBe('finished');
    expect(result.current.isPractice).toBe(true);

    act(() => result.current.playAgain());
    expect(result.current.isPractice).toBe(false);
    expect(result.current.status).toBe('countdown');
    expect(result.current.text).not.toBe(first);
    expect(result.current.typed).toBe('');
    act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
    expect(result.current.status).toBe('running');
    expect(result.current.remainingSeconds).toBe(60);
  });

  it('ignores keys until Start and the countdown are done, and Start works only once', () => {
    const { result } = renderHook(() => useTypingTest());
    const text = result.current.text;

    typeText(result, text[0] as string);
    expect(result.current.typed).toBe('');
    expect(result.current.status).toBe('idle');

    act(() => result.current.start());
    expect(result.current.status).toBe('countdown');
    expect(result.current.countdown).toBe(3);
    typeText(result, text[0] as string);
    expect(result.current.typed).toBe('');

    act(() => jest.advanceTimersByTime(1500));
    expect(result.current.countdown).toBe(2);
    act(() => result.current.start());
    act(() => jest.advanceTimersByTime(1500));
    expect(result.current.status).toBe('running');
    expect(result.current.countdown).toBeNull();

    // Start does nothing while the test is running.
    act(() => result.current.start());
    expect(result.current.status).toBe('running');
    typeText(result, text[0] as string);
    expect(result.current.typed).toBe(text[0]);
  });

  it('ends early with End game: the end screen shows how far it got, and nothing is saved', () => {
    const { result } = renderHook(() => useTypingTest());
    const text = result.current.text;
    startTest(result);
    typeText(result, text.slice(0, 10));
    act(() => jest.advanceTimersByTime(12_000));
    act(() => result.current.endEarly());
    expect(result.current.status).toBe('finished');
    expect(result.current.endedEarly).toBe(true);
    expect(result.current.stats.elapsedMs).toBe(12_000);
    expect(result.current.history).toHaveLength(0);
    expect(result.current.lastResult).toBeNull();
    expect(result.current.isNewBest).toBe(false);
    // Ending twice changes nothing; Play again starts a fresh test that counts.
    act(() => result.current.endEarly());
    expect(result.current.stats.elapsedMs).toBe(12_000);
    act(() => result.current.playAgain());
    expect(result.current.endedEarly).toBe(false);
    expect(result.current.status).toBe('countdown');
  });

  it('ends early during the countdown with nothing typed', () => {
    const { result } = renderHook(() => useTypingTest());
    act(() => result.current.start());
    act(() => result.current.endEarly());
    expect(result.current.status).toBe('finished');
    expect(result.current.stats.elapsedMs).toBe(0);
    act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
    expect(result.current.status).toBe('finished');
    act(() => result.current.restart());
    expect(result.current.status).toBe('idle');
    expect(result.current.endedEarly).toBe(false);
  });

  it('holds the clock while the End game question is open, for the countdown and the test', () => {
    const { result } = renderHook(() => useTypingTest());
    const text = result.current.text;
    act(() => result.current.start());
    act(() => jest.advanceTimersByTime(1000));
    act(() => result.current.pause(true));
    act(() => jest.advanceTimersByTime(10_000));
    expect(result.current.status).toBe('countdown');
    act(() => result.current.pause(false));
    act(() => jest.advanceTimersByTime(COUNTDOWN_MS - 1000 - TICK_MS));
    expect(result.current.status).toBe('countdown');
    act(() => jest.advanceTimersByTime(2 * TICK_MS));
    expect(result.current.status).toBe('running');

    typeText(result, text.slice(0, 5));
    act(() => jest.advanceTimersByTime(10_000));
    act(() => result.current.pause(true));
    act(() => result.current.pause(true));
    act(() => jest.advanceTimersByTime(120_000));
    expect(result.current.status).toBe('running');
    act(() => result.current.pause(false));
    act(() => result.current.pause(false));
    expect(result.current.remainingSeconds).toBe(50);
    act(() => jest.advanceTimersByTime(50_000 + TICK_MS));
    expect(result.current.status).toBe('finished');
  });

  it('starts with Enter and cancels the countdown with a restart', () => {
    const { result } = renderHook(() => useTypingTest());
    const enter = { key: 'Enter', preventDefault: jest.fn() };

    act(() => result.current.onKeyDown(enter as unknown as KeyboardEvent<HTMLInputElement>));
    expect(enter.preventDefault).toHaveBeenCalled();
    expect(result.current.status).toBe('countdown');

    act(() => result.current.restart());
    expect(result.current.status).toBe('idle');
    act(() => jest.advanceTimersByTime(5000));
    expect(result.current.status).toBe('idle');
    expect(result.current.remainingSeconds).toBe(60);
  });

  describe('signed in', () => {
    const run = (rpc: jest.Mock) => {
      act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'olena@example.com' }));
      act(() => useAppStore.getState().setTests([]));
      const wrapper = ({ children }: { children: ReactNode }) =>
        createElement(SupabaseContext, { value: { rpc } as unknown as SupabaseClient }, children);
      return renderHook(() => useTypingTest(), { wrapper });
    };

    it('starts a checked run with the countdown and sends what was typed when the time is up', async () => {
      jest.useRealTimers();
      jest.useFakeTimers();
      const rpc = jest.fn(async (name: string) => ({ data: name === 'start_typing_run' ? 'x' : null, error: name === 'start_typing_run' ? null : { message: 'refused' } }));
      const { result } = run(rpc);
      const text = result.current.text;

      act(() => result.current.start());
      expect(rpc).toHaveBeenCalledWith(
        'start_typing_run',
        expect.objectContaining({ p_duration: 60, p_variant: 'paragraphs', p_stop_on_error: true, p_text: text }),
      );
      act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
      typeText(result, text.slice(0, 5));
      act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
      await act(async () => {
        await Promise.resolve();
      });
      expect(rpc).toHaveBeenCalledWith('finish_typing_run', expect.objectContaining({ p_typed: text.slice(0, 5), p_keystrokes: 5, p_mistakes: 0 }));

      // "Play again" starts the next checked run at once, with the new text.
      rpc.mockClear();
      act(() => result.current.playAgain());
      expect(rpc).toHaveBeenCalledWith('start_typing_run', expect.objectContaining({ p_text: result.current.text }));
      expect(result.current.text).not.toBe(text);
    });

    it('keeps a checked test running while the question is open (the database keeps its clock), and End game drops it', async () => {
      jest.useRealTimers();
      jest.useFakeTimers();
      const rpc = jest.fn(async () => ({ data: 'x', error: null }));
      const { result } = run(rpc);
      startTest(result);
      act(() => result.current.pause(true));
      act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
      expect(result.current.status).toBe('finished');
      act(() => result.current.pause(false));
      await act(async () => {
        await Promise.resolve();
      });
      expect(rpc).toHaveBeenCalledWith('finish_typing_run', expect.anything());

      rpc.mockClear();
      act(() => result.current.playAgain());
      act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
      act(() => result.current.endEarly());
      await act(async () => {
        await Promise.resolve();
      });
      expect(rpc).not.toHaveBeenCalledWith('finish_typing_run', expect.anything());
    });

    it('cancels the run with the countdown, and makes none for practice', async () => {
      jest.useRealTimers();
      jest.useFakeTimers();
      const rpc = jest.fn(async () => ({ data: 'x', error: null }));
      const { result } = run(rpc);

      act(() => result.current.start());
      act(() => result.current.restart());
      act(() => jest.advanceTimersByTime(COUNTDOWN_MS));
      expect(result.current.status).toBe('idle');

      startTest(result);
      typeText(result, 'x');
      act(() => jest.advanceTimersByTime(60_000 + TICK_MS));
      rpc.mockClear();
      act(() => result.current.practiceMissedWords());
      act(() => result.current.start());
      expect(rpc).not.toHaveBeenCalled();
    });
  });
});
