import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { MemoryMatch } from '../../../src/games/memory-match/MemoryMatch';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const LAYOUT = [0, 8, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;
type Player = { name: string; turn: string; me?: boolean; score?: number | null; detail?: number | null; place?: number | null };

const classGame = (status: string, me: string | null, players: Player[]) => ({
  id: ID,
  game: 'memory-match',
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

/** A server with one class game; flips run on the fixed layout (cards 2k and 2k + 1 are a pair). */
const server = (game: () => unknown, overrides: Handlers = {}) => {
  let open: number | null = null;
  let found = 0;
  const handlers: Handlers = {
    get_class_game: () => game(),
    join_class_game: () => game(),
    create_class_game: () => ID,
    start_class_memory_turn: () => ({ run: 'turn-1', found: [], lang: 'es' }),
    flip_memory_card: ({ p_card }) => {
      const index = p_card as number;
      const value = LAYOUT[index] as number;
      const face = { card: index, text: `w${index}`, lang: value < 8 ? 'en' : 'es' };
      if (open === null) {
        open = index;
        return { ...face, pair: false };
      }
      const match = value % 8 === (LAYOUT[open] as number) % 8;
      open = null;
      if (match) found += 1;
      return { ...face, pair: true, match, done: found === 8, ...(found === 8 ? { ms: 25000, paced: true, best_ms: null, pairs: [{ en: 'tea', uk: 'té' }] } : {}) };
    },
    end_memory_run: () => true,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderAt = async (client: SupabaseClient, entry = `/memory-match?class=${ID}`) => {
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[entry]}>
          <MemoryMatch />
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

describe('Memory Match with a class', () => {
  it('asks a teacher for the card language first, then makes the class game with their board', async () => {
    as('teacher');
    sessionStorage.clear();
    const { client, rpc } = server(() => classGame('lobby', 'teacher', []));
    await renderAt(client, '/memory-match');
    await click('Play with class');
    expect(rpc).not.toHaveBeenCalledWith('create_class_game', expect.anything());
    await click('Spanish');
    await click('Play with class');
    expect(rpc).toHaveBeenCalledWith('create_class_game', { p_game: 'memory-match', p_level: expect.any(String), p_lang: 'es' });
    expect(await screen.findByTestId('class-panel')).toBeInTheDocument();
  });

  it('plays a student’s turn on the class board and shows the times in the table', async () => {
    as('student');
    let state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }, { name: 'Olena', turn: 'done' }]);
    const { client, rpc } = server(() => state);
    await renderAt(client);
    await click('Play now');
    expect(rpc).toHaveBeenCalledWith('start_class_memory_turn', { p_class: ID });
    state = classGame('done', 'player', [
      { name: 'Taras', turn: 'done', me: true, score: 25000, detail: 0, place: 1 },
      { name: 'Olena', turn: 'done', score: 0, detail: 3, place: 2 },
    ]);
    for (let card = 0; card < 16; card += 1) {
      await act(async () => {
        fireEvent.click(screen.getByTestId(`card-${card}`));
      });
    }
    await act(async () => {});
    const table = screen.getByTestId('class-results');
    expect(within(table).getByRole('columnheader', { name: 'Time' })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: 'Taras (you)' }).closest('tr')).toHaveTextContent('🥇 1Taras (you)025.0 s');
    expect(within(table).getByRole('rowheader', { name: 'Olena' }).closest('tr')).toHaveTextContent('3–');
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('ends a turn after asking and closes it on the server', async () => {
    as('student');
    let state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }, { name: 'Olena', turn: 'playing' }]);
    const { client, rpc } = server(() => state);
    await renderAt(client);
    await click('Play now');
    state = classGame('playing', 'player', [{ name: 'Taras', turn: 'done', me: true }, { name: 'Olena', turn: 'playing' }]);
    await click('End game');
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('back to the class game');
    await click('End it');
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('end_memory_run', { p_run: 'turn-1' });
    expect(screen.getByTestId('class-waiting')).toBeInTheDocument();
  });

  it('says so when a turn can’t start', async () => {
    as('student');
    const { client } = server(() => classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }]), { start_class_memory_turn: () => undefined });
    await renderAt(client);
    await click('Play now');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t start');
  });
});
