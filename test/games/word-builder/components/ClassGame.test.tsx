import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { WordBuilder } from '../../../../src/games/word-builder/WordBuilder';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';
import { useAppStore } from '../../../../src/store/appStore';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const START = { session: 's-1', big_word: 'trouble', possible: 3, minutes: 3, min_length: 3, seconds_left: 180, found: [], day: null, number: null, counted: false };
const RESULT = { session: 's-1', found: ['rot'], answers: [{ word: 'rot', uk: null }], day: null, number: null, counted: false };

type Player = { name: string; turn: string; me?: boolean; score?: number | null; detail?: number | null; place?: number | null };

const classGame = (status: string, me: string | null, players: Player[]) => ({
  id: ID,
  game: 'word-builder',
  status,
  me,
  teacher: { name: 'Ms K', avatar: null },
  created_at: '2026-12-26T10:00:00Z',
  started_at: status === 'lobby' ? null : '2026-12-26T10:05:00Z',
  start_until: status === 'lobby' ? null : '2999-01-01T00:00:00Z',
  max: 30,
  count: players.length,
  players: players.map(({ name, turn, me: mine = false, score = null, detail = null, place = null }) => ({ name, avatar: null, guest: false, me: mine, turn, score, detail, place })),
});

const clientWith = (replies: Record<string, () => unknown>) => {
  const rpc = jest.fn(async (name: string, _args?: unknown) => {
    const reply = replies[name];
    const data = reply ? reply() : undefined;
    return data === undefined ? { data: null, error: { message: 'none' } } : { data, error: null };
  });
  return { rpc, client: { rpc } as unknown as SupabaseClient };
};

const renderAt = (path: string, client: SupabaseClient) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SupabaseContext value={client}>
        <Routes>
          <Route path="/word-builder/*" element={<WordBuilder />} />
        </Routes>
      </SupabaseContext>
    </MemoryRouter>,
  );

const as = (role: 'student' | 'teacher') =>
  act(() => {
    useAppStore.getState().setAuth('signedIn', { id: 'u2', email: 'me@example.com' });
    useAppStore.setState({ profile: { ...useAppStore.getState().profile, role } } as never);
  });

describe('class games in Word Builder', () => {
  it('lets a teacher make a class game beside “Challenge a friend”', async () => {
    as('teacher');
    const user = userEvent.setup();
    const { rpc, client } = clientWith({ create_class_game: () => ID, get_class_game: () => classGame('lobby', 'teacher', []), join_class_game: () => classGame('lobby', 'teacher', []) });
    renderAt('/word-builder', client);
    await user.click(await screen.findByRole('button', { name: 'Play with class' }));
    expect(rpc).toHaveBeenCalledWith('create_class_game', { p_game: 'word-builder' });
    expect(await screen.findByTestId('class-panel')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('plays a student’s turn on the class word, ends it after asking, and shows the table', async () => {
    as('student');
    const user = userEvent.setup();
    let state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }]);
    const { rpc, client } = clientWith({
      get_class_game: () => state,
      join_class_game: () => state,
      start_class_word_builder_turn: () => START,
      submit_word: () => 'ok',
      finish_session: () => RESULT,
    });
    renderAt(`/word-builder?class=${ID}`, client);
    expect(await screen.findByText(/same big word/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Play now' }));
    expect(rpc).toHaveBeenCalledWith('start_class_word_builder_turn', { p_class: ID });
    await user.type(await screen.findByRole('textbox', { name: 'Your word' }), 'rot{Enter}');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('submit_word', { p_session: 's-1', p_word: 'rot' }));
    state = classGame('done', 'player', [{ name: 'Taras', turn: 'done', me: true, score: 1, detail: 3, place: 1 }]);
    await user.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('you go back to the class game');
    await user.click(screen.getByRole('button', { name: 'End it' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('finish_session', { p_session: 's-1' }));
    const table = await screen.findByTestId('class-results');
    expect(within(table).getByRole('columnheader', { name: 'Longest' })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: 'Taras (you)' }).closest('tr')).toHaveTextContent('🥇 1Taras (you)31');
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('says so when the turn can’t start', async () => {
    as('student');
    const user = userEvent.setup();
    const state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }]);
    const { client } = clientWith({ get_class_game: () => state, join_class_game: () => state });
    renderAt(`/word-builder?class=${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Play now' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t start');
  });
});
