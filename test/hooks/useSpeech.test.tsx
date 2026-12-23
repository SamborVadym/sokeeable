import { act, renderHook } from '@testing-library/react';
import { useSpeech } from '../../src/hooks/useSpeech';
import type { Speech } from '../../src/utils/speech';

describe('useSpeech', () => {
  it('learns the voices when the browser lists them, and stops speaking on leaving', () => {
    let voices: Array<{ lang: string; localService: boolean }> = [];
    let listener: () => void = () => {};
    const synth = {
      speak: jest.fn(),
      cancel: jest.fn(),
      getVoices: () => voices,
      addEventListener: jest.fn((_: string, callback: () => void) => {
        listener = callback;
      }),
      removeEventListener: jest.fn(),
    };
    class Utterance {
      constructor(public text: string) {}
    }
    const speech = { synth, Utterance } as unknown as Speech;
    const { result, unmount } = renderHook(() => useSpeech(speech));
    expect(result.current.voice).toBe('unknown');
    voices = [{ lang: 'uk-UA', localService: true }];
    act(() => listener());
    expect(result.current.voice).toBe('no');
    result.current.say('hello', 1);
    result.current.prime();
    expect(synth.speak).not.toHaveBeenCalled();
    voices = [{ lang: 'en-GB', localService: true }];
    act(() => listener());
    result.current.say('hello', 1);
    result.current.prime();
    expect(synth.speak).toHaveBeenCalledTimes(2);
    unmount();
    expect(synth.removeEventListener).toHaveBeenCalledWith('voiceschanged', listener);
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('does nothing without speech', () => {
    const { result } = renderHook(() => useSpeech(null));
    expect(result.current.voice).toBe('no');
    expect(() => {
      result.current.say('x', 1);
      result.current.prime();
    }).not.toThrow();
  });
});
