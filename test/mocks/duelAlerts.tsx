import type { SupabaseClient } from '@supabase/supabase-js';
import { useDuelAlertsSync } from '../../src/hooks/useDuelAlerts';
import { useSupabase } from '../../src/hooks/useSupabase';

/** A row of `my_duels()`, as the database sends it. */
export const duelRow = (id: string, status: string, myTurn: string | null, extra: Record<string, unknown> = {}) => ({
  id,
  at: '2026-12-16T10:00:00Z',
  game: 'word-builder',
  opponent: { name: 'Olena_K', avatar: null },
  status,
  outcome: null,
  my_turn: myTurn,
  mine: null,
  theirs: null,
  ...extra,
});

export const duelPage = (items: unknown[]) => ({ won: 0, lost: 0, drawn: 0, your_move: items.length, total: items.length, items });

/** What `my_duels` answers now: the waiting list and the finished list (changeable during a test). */
export type DuelLists = { waiting: unknown[]; finished: unknown[]; fail?: boolean };

/** A client whose `my_duels` answers from `lists`, and `delete_duel` works. */
export const duelClient = (lists: DuelLists) => {
  const rpc = jest.fn(async (name: string, args?: { p_filter?: string }) => {
    if (name === 'delete_duel') return { data: null, error: null };
    if (lists.fail) return { data: null, error: { message: 'offline' } };
    return { data: duelPage(args?.p_filter === 'finished' ? lists.finished : lists.waiting), error: null };
  });
  const storage = { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }) }) };
  return { rpc, client: { rpc, storage } as unknown as SupabaseClient };
};

/** Runs the app's duel check, as `useApp` does. */
export const DuelAlertsSync = () => {
  useDuelAlertsSync(useSupabase());
  return null;
};
