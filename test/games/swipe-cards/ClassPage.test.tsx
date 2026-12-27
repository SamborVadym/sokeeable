import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SwipeCards } from '../../../src/games/swipe-cards/SwipeCards';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const APPLE = 'A round fruit with red or green skin that grows on trees.';
const CARDS = [
  { word: 'apple', definition: APPLE },
  { word: 'horse', definition: APPLE },
];

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;
type Player = { name: string; turn: string; me?: boolean; score?: number | null; detail?: number | null; place?: number | null };

const classGame = (status: string, me: string | null, players: Player[]) => ({
  id: ID,
  game: 'swipe-cards',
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

const server = (game: () => unknown, overrides: Handlers = {}) => {
  const answers: boolean[] = [];
  const handlers: Handlers = {
    get_class_game: () => game(),
    join_class_game: () => game(),
    start_class_game: () => game(),
    create_class_game: () => ID,
    start_class_swipe_turn: () => ({ run: 'turn-1', cards: CARDS, answered: 0, correct: 0, wrong: 0, ms_left: 60_000 }),
    answer_swipe_card: ({ p_yes }) => {
      answers.push(p_yes as boolean);
      return { ok: true, right: true, correct: answers.length, wrong: 0, ms_left: 50_000 };
    },
    finish_swipe_run: () => ({ correct: answers.length, wrong: 0, mistakes: [], counted: false, best: null }),
    end_swipe_run: () => null,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = await handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderPage = async (client: SupabaseClient, entry = `/swipe-cards?class=${ID}`) => {
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/swipe-cards" element={<SwipeCards />} />
          </Routes>
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );
  await act(async () => {});
};

const as = (role: 'student' | 'teacher') => {
  useAppStore.setState({
    auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } },
    profile: { ...useAppStore.getState().profile, role },
  } as never);
};

const click = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

describe('Swipe Cards with a class', () => {
  it('lets a teacher make a class game from the start screen', async () => {
    as('teacher');
    const { client, rpc } = server(() => classGame('lobby', 'teacher', []));
    await renderPage(client, '/swipe-cards');
    await click('Play with class');
    expect(rpc).toHaveBeenCalledWith('create_class_game', { p_game: 'swipe-cards' });
    expect(await screen.findByText(/class%20game%20of%20Swipe%20Cards|Invite your class/)).toBeInTheDocument();
  });

  it('plays a student’s turn on the class deck and shows the table with right and wrong answers', async () => {
    jest.useFakeTimers();
    as('student');
    let state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }]);
    const { client, rpc } = server(() => state);
    await renderPage(client);
    await click('Play now');
    expect(rpc).toHaveBeenCalledWith('start_class_swipe_turn', { p_class: ID });
    await act(async () => {
      fireEvent.keyDown(window, { key: 'ArrowRight' });
    });
    expect(rpc).toHaveBeenCalledWith('answer_swipe_card', { p_run: 'turn-1', p_index: 0, p_yes: true });
    state = classGame('done', 'player', [{ name: 'Taras', turn: 'done', me: true, score: 2, detail: 0, place: 1 }]);
    await act(async () => {
      fireEvent.keyDown(window, { key: 'ArrowRight' });
    });
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    await act(async () => {});
    const table = screen.getByTestId('class-results');
    expect(within(table).getByRole('columnheader', { name: 'Right' })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: 'Taras (you)' }).closest('tr')).toHaveTextContent('🥇 1Taras (you)02');
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    jest.useRealTimers();
  });

  it('ends a turn after asking and waits for the others', async () => {
    as('student');
    let state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }, { name: 'Olena', turn: 'playing' }]);
    const { client, rpc } = server(() => state);
    await renderPage(client);
    await click('Play now');
    state = classGame('playing', 'player', [{ name: 'Taras', turn: 'done', me: true }, { name: 'Olena', turn: 'playing' }]);
    await click('End game');
    await click('End it');
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('end_swipe_run', { p_run: 'turn-1' });
    expect(screen.getByTestId('class-waiting')).toBeInTheDocument();
  });

  it('says so when a turn can’t start', async () => {
    as('student');
    const { client } = server(() => classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }]), { start_class_swipe_turn: () => undefined });
    await renderPage(client);
    await click('Play now');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t start');
  });
});
