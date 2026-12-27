import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook } from '@testing-library/react';
import { useDuelPing, useLive, useLiveSync } from '../../src/hooks/useLive';
import { useAppStore } from '../../src/store/appStore';
import { fakeLive } from '../mocks/fakeLive';

const signIn = (id: string | null, status: 'signedIn' | 'guest' | 'signedOut' = 'signedIn') =>
  act(() => {
    useAppStore.getState().setAuth(id ? status : 'signedOut', id ? { id, email: 'a@b.c' } : null);
  });

describe('useLive', () => {
  afterEach(() => jest.useRealTimers());

  it('listens while there is a topic, and says whether it is connected', () => {
    const fake = fakeLive();
    const client = fake.live as unknown as SupabaseClient;
    const onSignal = jest.fn();
    const { result, rerender } = renderHook(({ topic }) => useLive(client, topic, onSignal), { initialProps: { topic: null as string | null } });
    expect(fake.channel).not.toHaveBeenCalled();
    expect(result.current).toBe(false);

    rerender({ topic: 'class:c1' });
    act(() => fake.status('class:c1', 'SUBSCRIBED'));
    expect(result.current).toBe(true);
    act(() => fake.send('class:c1', 'class', { id: 'c1' }));
    expect(onSignal).toHaveBeenCalledWith({ event: 'class', payload: { id: 'c1' } });

    rerender({ topic: null });
    expect(fake.removed).toEqual(['class:c1']);
    expect(result.current).toBe(false);
  });

  it('turns a burst of signals into one call at most every gap, the last one a moment later', () => {
    jest.useFakeTimers();
    const fake = fakeLive();
    const onSignal = jest.fn();
    const { unmount } = renderHook(() => useLive(fake.live as unknown as SupabaseClient, 'class:c1:teacher', onSignal, 1000));
    act(() => {
      fake.send('class:c1:teacher', 'class', { n: 1 });
      fake.send('class:c1:teacher', 'class', { n: 2 });
      fake.send('class:c1:teacher', 'class', { n: 3 });
    });
    expect(onSignal.mock.calls).toEqual([[{ event: 'class', payload: { n: 1 } }]]);
    act(() => jest.advanceTimersByTime(1000));
    expect(onSignal).toHaveBeenCalledTimes(2);
    expect(onSignal).toHaveBeenLastCalledWith({ event: 'class', payload: { n: 3 } });
    act(() => fake.send('class:c1:teacher', 'class', { n: 4 }));
    unmount();
    act(() => jest.advanceTimersByTime(1000));
    expect(onSignal).toHaveBeenCalledTimes(2);
  });
});

describe('useLiveSync', () => {
  it("listens to the signed-in player's own topic and passes duel news to the store", () => {
    const fake = fakeLive();
    renderHook(() => useLiveSync(fake.live as unknown as SupabaseClient));
    expect(fake.topics()).toEqual([]);

    signIn('u1');
    expect(fake.topics()).toEqual(['user:u1']);
    act(() => fake.status('user:u1', 'SUBSCRIBED'));
    expect(useAppStore.getState().liveOn).toBe(true);

    const version = useAppStore.getState().duelAlertsVersion;
    act(() => fake.send('user:u1', 'duel', { game: 'memory-match', id: 'd1' }));
    act(() => fake.send('user:u1', 'other', {}));
    expect(useAppStore.getState().duelPing).toEqual({ game: 'memory-match', id: 'd1', seq: 1 });
    expect(useAppStore.getState().duelAlertsVersion).toBe(version + 1);

    const NEW = '1f8b2c3d-1234-4abc-9def-0123456789ab';
    const OLD = '0f8b2c3d-1234-4abc-9def-0123456789ab';
    act(() => fake.send('user:u1', 'class', { game: 'word-dice', id: NEW, from: OLD }));
    expect(useAppStore.getState().classInvite).toEqual({ game: 'word-dice', id: NEW, from: OLD });

    signIn(null);
    expect(fake.topics()).toEqual([]);
    expect(useAppStore.getState().liveOn).toBe(false);
  });

  it('lets a guest listen too, and checks the duels again once a dropped connection is back', () => {
    const fake = fakeLive();
    renderHook(() => useLiveSync(fake.live as unknown as SupabaseClient));
    signIn('g1', 'guest');
    const version = () => useAppStore.getState().duelAlertsVersion;
    const start = version();
    act(() => fake.status('user:g1', 'SUBSCRIBED'));
    expect(version()).toBe(start);
    act(() => fake.status('user:g1', 'TIMED_OUT'));
    expect(useAppStore.getState().liveOn).toBe(false);
    act(() => fake.status('user:g1', 'SUBSCRIBED'));
    expect(version()).toBe(start + 1);
  });
});

describe('useDuelPing', () => {
  it("reads the duel again when it changed, waiting while the viewer's own turn is on", () => {
    const onChange = jest.fn();
    act(() => useAppStore.getState().pingDuel('word-dice', 'old'));
    const { rerender } = renderHook(({ paused }) => useDuelPing('d1', onChange, paused), { initialProps: { paused: false } });
    act(() => useAppStore.getState().pingDuel('word-dice', 'other'));
    expect(onChange).not.toHaveBeenCalled();

    act(() => useAppStore.getState().pingDuel('word-dice', 'd1'));
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender({ paused: true });
    act(() => useAppStore.getState().pingDuel('word-dice', 'd1'));
    expect(onChange).toHaveBeenCalledTimes(1);
    rerender({ paused: false });
    expect(onChange).toHaveBeenCalledTimes(2);
    rerender({ paused: false });
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('reads again on a clock while waiting: every 15 s with live signals down, every 2 min with them up, and when the tab comes back', () => {
    jest.useFakeTimers();
    try {
      const onChange = jest.fn();
      const { rerender } = renderHook(({ paused, waiting }) => useDuelPing('d1', onChange, paused, waiting), {
        initialProps: { paused: false, waiting: false },
      });
      act(() => jest.advanceTimersByTime(60_000));
      expect(onChange).not.toHaveBeenCalled();

      rerender({ paused: false, waiting: true });
      act(() => jest.advanceTimersByTime(15_000));
      expect(onChange).toHaveBeenCalledTimes(1);

      act(() => useAppStore.getState().setLiveOn(true));
      act(() => jest.advanceTimersByTime(60_000));
      expect(onChange).toHaveBeenCalledTimes(1);
      act(() => jest.advanceTimersByTime(60_000));
      expect(onChange).toHaveBeenCalledTimes(2);

      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(onChange).toHaveBeenCalledTimes(2);
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(onChange).toHaveBeenCalledTimes(3);

      rerender({ paused: true, waiting: true });
      act(() => jest.advanceTimersByTime(240_000));
      expect(onChange).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });
});
