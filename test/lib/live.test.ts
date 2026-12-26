import type { SupabaseClient } from '@supabase/supabase-js';
import { listenLive } from '../../src/lib/live';
import { fakeLive } from '../mocks/fakeLive';

describe('listenLive', () => {
  it('joins a private topic, passes its signals on and says when it is connected', () => {
    const fake = fakeLive();
    const onSignal = jest.fn();
    const onState = jest.fn();
    const stop = listenLive(fake.live as unknown as SupabaseClient, 'user:u1', onSignal, onState);
    expect(fake.configOf('user:u1')).toEqual({ private: true });

    fake.status('user:u1', 'SUBSCRIBED');
    fake.send('user:u1', 'duel', { game: 'word-dice', id: 'd1' });
    fake.send('user:u1', 'duel', 'not an object');
    fake.send('user:u1', 42, {});
    fake.status('user:u1', 'CHANNEL_ERROR');
    expect(onSignal.mock.calls).toEqual([
      [{ event: 'duel', payload: { game: 'word-dice', id: 'd1' } }],
      [{ event: 'duel', payload: {} }],
    ]);
    expect(onState.mock.calls).toEqual([[true], [false]]);

    stop();
    expect(fake.removed).toEqual(['user:u1']);
    expect(onState).toHaveBeenLastCalledWith(false);
  });

  it('does nothing, and never throws, where live signals are not there', () => {
    const onState = jest.fn();
    const stop = listenLive({} as SupabaseClient, 'user:u1', jest.fn(), onState);
    expect(onState).toHaveBeenCalledWith(false);
    expect(() => stop()).not.toThrow();
  });
});
