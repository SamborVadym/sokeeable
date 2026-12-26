import type { SupabaseClient } from '@supabase/supabase-js';
import type { LiveSignal } from '../types/live';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * Listens to one private topic of live signals (Supabase Realtime broadcast; the database decides who may join it) and
 * returns how to stop. `onState` says whether the connection is up: while it isn't, pages keep reading on their clock.
 * The only place that knows how live signals arrive, so another transport (SignalR) replaces this file alone. Never
 * throws: without live updates the app works as before.
 */
export const listenLive = (
  client: SupabaseClient,
  topic: string,
  onSignal: (signal: LiveSignal) => void,
  onState: (connected: boolean) => void,
): (() => void) => {
  try {
    const channel = client.channel(topic, { config: { private: true } });
    channel.on('broadcast', { event: '*' }, (message: { event?: unknown; payload?: unknown }) => {
      if (typeof message.event !== 'string') return;
      onSignal({ event: message.event, payload: isRecord(message.payload) ? message.payload : {} });
    });
    channel.subscribe((status: string) => onState(status === 'SUBSCRIBED'));
    return () => {
      onState(false);
      void client.removeChannel(channel);
    };
  } catch {
    onState(false);
    return () => undefined;
  }
};
