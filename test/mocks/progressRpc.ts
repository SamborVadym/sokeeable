import type { SupabaseClient } from '@supabase/supabase-js';

/** Every count `my_achievements` sends, at 0. */
export const NO_COUNTS: Record<string, number | null> = Object.fromEntries(
  ['results', 'games', 'streak', 'early', 'night', 'photo', 'duel_wins', 'words', 'long_word', 'daily', 'typing_tests', 'traps_runs',
    'grammar_runs', 'typing_wpm', 'typing_perfect', 'traps_best', 'grammar_best', 'sentences', 'memory_boards', 'memory_clean',
    'picture_rounds', 'picture_perfect', 'dice_rounds', 'dice_best', 'dice_long', 'swipe_rounds', 'swipe_best', 'swipe_clean',
    'guess_solved', 'guess_sharp', 'guess_streak', 'listen_rounds', 'listen_perfect', 'listen_sentences', 'phrasal_rounds', 'phrasal_perfect', 'phrasal_right', 'mistakes_fixed', 'irregular_rounds', 'irregular_perfect', 'irregular_verbs', 'groups_rounds', 'groups_perfect', 'groups_found', 'tense_rounds', 'tense_perfect', 'tense_solved', 'verb_rounds', 'verb_perfect', 'verb_right'].map((key) => [key, 0]),
);

export type ProgressState = {
  points: number;
  week?: string;
  days: Array<{ day: string; count: number }>;
  counts?: Record<string, number | null>;
  /** A function that can't be read. */
  broken?: string;
};

/** A client whose `my_league`, `my_activity` and `my_achievements` answer from `state` (change it between reads). */
export const progressClient = (state: ProgressState) => {
  const rpc = jest.fn(async (name: string) => {
    if (name === state.broken) return { data: null, error: { message: 'no' } };
    if (name === 'my_league')
      return { data: { week: state.week ?? '2026-12-21', ends_at: '2026-12-27T22:00:00+00:00', points: state.points, hidden: false, tier: 0, place: 1, size: 1, promote: 1, demote: 0, to_promotion: null, to_safety: null, group: [], history: [], result: null }, error: null };
    if (name === 'my_activity') return { data: state.days, error: null };
    if (name === 'my_achievements') return { data: { memory_fastest_ms: null, ...NO_COUNTS, ...state.counts }, error: null };
    return { data: null, error: { message: 'unknown' } };
  });
  return { rpc, client: { rpc } as unknown as SupabaseClient };
};
