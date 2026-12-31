import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { WordDice } from '../../../src/games/word-dice/WordDice';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';
import { fakeLive } from '../../mocks/fakeLive';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const TILES = ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'];

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;
type Player = { name: string; turn: string; me?: boolean; guest?: boolean; score?: number | null; detail?: number | null; place?: number | null };

const player = ({ name, turn, me = false, guest = false, score = null, detail = null, place = null }: Player) => ({ name, avatar: null, guest, me, turn, score, detail, place });

const classGame = (status: string, me: string | null, players: Player[], extra: Record<string, unknown> = {}) => ({
  id: ID,
  game: 'word-dice',
  status,
  me,
  teacher: { name: 'Ms K', avatar: null },
  created_at: '2026-12-26T10:00:00Z',
  started_at: status === 'lobby' ? null : '2026-12-26T10:05:00Z',
  start_until: status === 'lobby' ? null : '2999-01-01T00:00:00Z',
  max: 30,
  count: players.length,
  players: players.map(player),
  ...extra,
});

const server = (game: () => unknown, overrides: Handlers = {}) => {
  const found: string[] = [];
  const handlers: Handlers = {
    get_class_game: () => game(),
    join_class_game: () => game(),
    start_class_game: () => game(),
    start_class_dice_turn: () => ({ run: 'turn-1', tiles: TILES, seconds_left: 180, found: [], score: 0 }),
    submit_dice_word: ({ p_path }) => {
      const word = (p_path as number[]).map((i) => TILES[i]).join('');
      found.push(word);
      return { ok: true, word, points: word.length - 2, score: found.length };
    },
    finish_dice_run: () => ({ score: found.length, words: found.map((word) => ({ word, uk: null })), counted: false, best: null }),
    end_dice_run: () => null,
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = await handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderClass = async (client: SupabaseClient | null, entry = `/word-dice?class=${ID}`) => {
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/word-dice" element={<WordDice />} />
            <Route path="/" element={<p>Home page</p>} />
          </Routes>
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );
  await act(async () => {});
};

const as = (status: 'signedIn' | 'signedOut', role: 'student' | 'teacher' | null = null) => {
  useAppStore.setState({
    auth: { status, account: status === 'signedIn' ? { id: 'u1', email: 'a@b.c' } : null },
    profile: { ...useAppStore.getState().profile, role },
  } as never);
};

const click = async (name: string) => {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
};

const type = async (word: string) => {
  for (const key of [...word, 'Enter']) {
    await act(async () => {
      fireEvent.keyDown(window, { key });
    });
  }
};

afterEach(() => {
  jest.useRealTimers();
});

describe('Word Dice with a class', () => {
  it('shows "Play with class" only to a signed-in teacher, and opens the new class game', async () => {
    as('signedIn', 'teacher');
    const { client, rpc } = server(() => classGame('lobby', 'teacher', []), { create_class_game: () => ID });
    await renderClass(client, '/word-dice');
    await click('Play with class');
    expect(rpc).toHaveBeenCalledWith('create_class_game', { p_game: 'word-dice' });
    expect(await screen.findByRole('heading', { name: 'Class game' })).toBeInTheDocument();
  });

  it('says so when the class game can’t be made', async () => {
    as('signedIn', 'teacher');
    const { client } = server(() => null);
    await renderClass(client, '/word-dice');
    await click('Play with class');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t be made');
  });

  it('hides "Play with class" from students', async () => {
    as('signedIn', 'student');
    const { client } = server(() => null);
    await renderClass(client, '/word-dice');
    expect(screen.queryByRole('button', { name: 'Play with class' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Challenge a friend' })).toBeInTheDocument();
  });

  it('gives the teacher the link and who has joined, starts for everyone, then shows the live table', async () => {
    jest.useFakeTimers();
    as('signedIn', 'teacher');
    let state = classGame('lobby', 'teacher', []);
    const { client, rpc } = server(() => state);
    await renderClass(client);

    expect(screen.getByTestId('duel-link')).toHaveValue(`http://localhost/?class=${ID}`);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining('class%20game%20of%20Word%20Dice'));
    expect(screen.getByText('Nobody has joined yet. The list fills in by itself.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start for everyone' })).toBeDisabled();
    // No "Play a round" out of the class game, only Home.
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();

    // Students join while the page is open: it reads the class again by itself.
    state = classGame('lobby', 'teacher', [{ name: 'Olena', turn: 'ready', score: 0, detail: 0 }, { name: 'Max', turn: 'ready', guest: true, score: 0, detail: 0 }]);
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(screen.getByText('Students in: 2 of 30')).toBeInTheDocument();
    expect(within(screen.getByTestId('class-names')).getByText('Max (guest)')).toBeInTheDocument();

    state = classGame('playing', 'teacher', [{ name: 'Olena', turn: 'playing', score: 5, detail: 3 }, { name: 'Max', turn: 'done', guest: true, score: 2, detail: 1 }]);
    await click('Start for everyone');
    expect(rpc).toHaveBeenCalledWith('start_class_game', { p_class: ID });
    expect(screen.getByText('Finished: 1 of 2')).toBeInTheDocument();
    const live = screen.getByTestId('class-live');
    expect(within(live).getByRole('rowheader', { name: 'Olena' }).closest('tr')).toHaveTextContent('Olenaplaying35');
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    const reads = rpc.mock.calls.length;
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(rpc.mock.calls.length).toBeGreaterThan(reads);
  });

  it('shows a join and a score to the teacher at once over the live connection, and checks on the clock less often', async () => {
    jest.useFakeTimers();
    as('signedIn', 'teacher');
    let state = classGame('lobby', 'teacher', []);
    const { client: base, rpc } = server(() => state);
    const live = fakeLive();
    await renderClass({ ...base, ...live.live } as unknown as SupabaseClient);
    const topic = `class:${ID}:teacher`;
    expect(live.topics()).toEqual([topic]);
    await act(async () => live.status(topic, 'SUBSCRIBED'));

    state = classGame('lobby', 'teacher', [{ name: 'Olena', turn: 'ready', score: 0, detail: 0 }]);
    await act(async () => live.send(topic, 'class', { id: ID }));
    expect(screen.getByText('Students in: 1 of 30')).toBeInTheDocument();

    // The 4-second clock now only backs the signals up.
    const reads = rpc.mock.calls.length;
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(rpc.mock.calls.length).toBe(reads);
    await act(async () => {
      jest.advanceTimersByTime(11_000);
    });
    expect(rpc.mock.calls.length).toBe(reads + 1);

    // Once the class is over, nothing is listened to any more.
    state = classGame('done', 'teacher', [{ name: 'Olena', turn: 'done', score: 4, detail: 2, place: 1 }]);
    await act(async () => {
      jest.advanceTimersByTime(1000);
      live.send(topic, 'class', { id: ID });
    });
    expect(live.topics()).toEqual([]);
  });

  it('tells the teacher when the start failed', async () => {
    as('signedIn', 'teacher');
    const { client } = server(() => classGame('lobby', 'teacher', [{ name: 'Olena', turn: 'ready' }]), { start_class_game: () => undefined });
    await renderClass(client);
    await click('Start for everyone');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t start');
  });

  it('lets a student join, wait for the start, play one turn on the class dice, wait for the others, and see the table', async () => {
    jest.useFakeTimers();
    as('signedIn', 'student');
    let state = classGame('lobby', null, [{ name: 'Olena', turn: 'ready' }]);
    const { client, rpc } = server(() => state, {
      join_class_game: () => {
        state = classGame('lobby', 'player', [{ name: 'Olena', turn: 'ready' }, { name: 'Taras', turn: 'ready', me: true }]);
        return state;
      },
    });
    await renderClass(client);
    expect(rpc).toHaveBeenCalledWith('join_class_game', { p_class: ID });
    expect(screen.getByText(/You’re in!/)).toBeInTheDocument();
    expect(screen.getByText('Taras (you)')).toBeInTheDocument();

    state = classGame('playing', 'player', [{ name: 'Olena', turn: 'playing' }, { name: 'Taras', turn: 'ready', me: true }]);
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(screen.getByText('The game has started!')).toBeInTheDocument();
    await click('Play now');
    expect(rpc).toHaveBeenCalledWith('start_class_dice_turn', { p_class: ID });
    await type('cat');
    expect(rpc).toHaveBeenCalledWith('submit_dice_word', { p_run: 'turn-1', p_path: [0, 1, 2] });

    state = classGame('playing', 'player', [{ name: 'Olena', turn: 'playing' }, { name: 'Taras', turn: 'done', me: true }]);
    await act(async () => {
      jest.advanceTimersByTime(181_000);
    });
    await act(async () => {});
    expect(screen.getByTestId('class-waiting')).toBeInTheDocument();
    expect(screen.getByTestId('dice-word-list')).toHaveTextContent('cat');

    state = classGame('done', 'player', [
      { name: 'Olena', turn: 'done', score: 9, detail: 4, place: 1 },
      { name: 'Taras', turn: 'done', me: true, score: 1, detail: 1, place: 2 },
    ]);
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(screen.getByRole('heading', { name: 'Class results' })).toBeInTheDocument();
    const table = screen.getByTestId('class-results');
    expect(within(table).getByRole('rowheader', { name: 'Taras (you)' }).closest('tr')).toHaveTextContent('🥈 2Taras (you)11');
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('ends a student’s turn after asking: the server closes it with the score it has', async () => {
    as('signedIn', 'student');
    let state = classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }, { name: 'Olena', turn: 'ready' }]);
    const { client, rpc } = server(() => state);
    await renderClass(client);
    await click('Play now');
    state = classGame('playing', 'player', [{ name: 'Taras', turn: 'done', me: true }, { name: 'Olena', turn: 'ready' }]);
    await click('End game');
    expect(screen.getByText(/back to the class game/)).toBeInTheDocument();
    await click('End it');
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('end_dice_run', { p_run: 'turn-1' });
    expect(screen.getByTestId('class-waiting')).toBeInTheDocument();
  });

  it('says so when a turn can’t start', async () => {
    as('signedIn', 'student');
    const { client } = server(() => classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }]), { start_class_dice_turn: () => undefined });
    await renderClass(client);
    await click('Play now');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t start');
  });

  it('offers a signed-out visitor a guest name or signing in while the class joins', async () => {
    as('signedOut');
    const { client, rpc } = server(() => classGame('lobby', null, [{ name: 'Olena', turn: 'ready' }]));
    await renderClass(client);
    expect(rpc).not.toHaveBeenCalledWith('join_class_game', expect.anything());
    expect(screen.getByTestId('guest-play')).toBeInTheDocument();
    expect(screen.getByText('Teacher: Ms K')).toBeInTheDocument();
    await click('Sign in');
    expect(useAppStore.getState().dialog).toBe('signIn');
  });

  it.each([
    ['closed', classGame('playing', null, []), 'already started or is full'],
    ['expired', classGame('expired', null, []), 'never started'],
    ['missed', classGame('done', 'player', [{ name: 'Taras', turn: 'missed', me: true }]), 'Class results'],
    ['too late', classGame('playing', 'player', [{ name: 'Taras', turn: 'ready', me: true }], { start_until: '2000-01-01T00:00:00Z' }), 'too late to begin'],
    ['missed while still playing', classGame('playing', 'player', [{ name: 'Taras', turn: 'missed', me: true }]), 'didn’t play in time'],
  ])('explains a class game the viewer can’t play (%s)', async (_name, state, text) => {
    as('signedIn', 'student');
    const { client } = server(() => state);
    await renderClass(client);
    expect(screen.getByText(new RegExp(text))).toBeInTheDocument();
  });

  it('says when there is no such class game', async () => {
    as('signedIn', 'student');
    const { client } = server(() => null);
    await renderClass(client);
    expect(screen.getByText('This class game doesn’t exist.')).toBeInTheDocument();
  });

  it('shows a missing class game without a server', async () => {
    as('signedOut');
    await renderClass(null);
    expect(screen.getByText('This class game doesn’t exist.')).toBeInTheDocument();
  });
  describe('play again', () => {
    const NEXT = '1f8b2c3d-1234-4abc-9def-0123456789ab';
    const results: Player[] = [{ name: 'Olena', turn: 'done', score: 9, detail: 4, place: 1 }];
    const mine: Player[] = [{ name: 'Olena', turn: 'done', score: 9, detail: 4, place: 1, me: true }];

    it('lets the teacher start a new game for the class once it is over, and opens it', async () => {
      as('signedIn', 'teacher');
      const { client, rpc } = server(
        () => null,
        {
          get_class_game: ({ p_class }) => (p_class === NEXT ? { ...classGame('lobby', 'teacher', []), id: NEXT } : classGame('done', 'teacher', results)),
          replay_class_game: () => NEXT,
        },
      );
      await renderClass(client);
      expect(screen.getByText(/Students who still have the site open join it by themselves/)).toBeInTheDocument();
      await click('Play again with this class');
      await act(async () => {});
      expect(rpc).toHaveBeenCalledWith('replay_class_game', { p_class: ID });
      expect(rpc).toHaveBeenCalledWith('get_class_game', { p_class: NEXT });
      expect(screen.getByRole('button', { name: 'Start for everyone' })).toBeInTheDocument();
    });

    it('says so when the new game can’t be made', async () => {
      as('signedIn', 'teacher');
      const { client } = server(() => classGame('done', 'teacher', results));
      await renderClass(client);
      await click('Play again with this class');
      expect(screen.getByRole('alert')).toHaveTextContent('couldn’t be made');
    });

    it('moves a student whose results are open into the teacher’s new game, which joins it', async () => {
      jest.useFakeTimers();
      as('signedIn', 'student');
      let next: string | null = null;
      const { client, rpc } = server(() => null, {
        get_class_game: ({ p_class }) => (p_class === NEXT ? { ...classGame('lobby', null, []), id: NEXT } : classGame('done', 'player', mine, { next })),
        join_class_game: () => ({ ...classGame('lobby', 'player', mine), id: NEXT }),
      });
      await renderClass(client);
      expect(screen.getByText(/you’ll join it from here by yourself/)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Play again with this class' })).not.toBeInTheDocument();
      next = NEXT;
      await act(async () => {
        jest.advanceTimersByTime(15_000);
      });
      await act(async () => {});
      expect(rpc).toHaveBeenCalledWith('join_class_game', { p_class: NEXT });
      expect(screen.getByText(/You’re in!/)).toBeInTheDocument();
    });

    it('leaves a student on the results when the next game was made before they opened them', async () => {
      as('signedIn', 'student');
      const { client, rpc } = server(() => classGame('done', 'player', mine, { next: NEXT }));
      await renderClass(client);
      expect(screen.getByRole('heading', { name: 'Class results' })).toBeInTheDocument();
      expect(rpc).not.toHaveBeenCalledWith('get_class_game', { p_class: NEXT });
    });
  });
});

describe('a class page whose reads fail', () => {
  const lobby = () => classGame('lobby', 'player', [{ name: 'Me', turn: 'ready', me: true }]);
  const wait = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });

  it('keeps the class on the page and goes on reading after a failed read', async () => {
    jest.useFakeTimers();
    as('signedIn', 'student');
    let reply: unknown = lobby();
    const { client } = server(() => reply);
    await renderClass(client);
    reply = undefined;
    await wait(4000);
    expect(screen.getByTestId('class-panel')).toBeInTheDocument();

    reply = classGame('playing', 'player', [{ name: 'Me', turn: 'ready', me: true }]);
    await wait(4000);
    expect(screen.getByRole('button', { name: 'Play now' })).toBeInTheDocument();
    jest.useRealTimers();
  });

  it('tries again when the first read fails', async () => {
    jest.useFakeTimers();
    as('signedIn', 'student');
    let fail = true;
    const { client } = server(() => (fail ? undefined : lobby()));
    await renderClass(client);
    expect(screen.getByText('Couldn’t load the class game. Trying again…')).toBeInTheDocument();

    fail = false;
    await wait(4000);
    expect(screen.getByTestId('class-panel')).toBeInTheDocument();
    jest.useRealTimers();
  });
});

describe('leaving the game during a class turn', () => {
  let hidden = false;
  const setHidden = async (value: boolean) => {
    await act(async () => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    });
  };
  beforeAll(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  });
  afterAll(() => {
    hidden = false;
  });

  it('shows the teacher who is away now and who left, next to each student', async () => {
    as('signedIn', 'teacher');
    const game = classGame('playing', 'teacher', [{ name: 'Olena', turn: 'playing', score: 5, detail: 3 }, { name: 'Max', turn: 'done', score: 2, detail: 1 }]);
    (game.players[0] as Record<string, unknown>)['away'] = { times: 0, seconds: 0, gone: true };
    (game.players[1] as Record<string, unknown>)['away'] = { times: 1, seconds: 8, gone: false };
    const { client } = server(() => game);
    await renderClass(client);
    const live = screen.getByTestId('class-live');
    expect(within(live).getByRole('rowheader', { name: /Olena/ })).toHaveTextContent('Away from the game now');
    expect(within(live).getByRole('rowheader', { name: /Max/ })).toHaveTextContent('Left the game: 1× · 8 s');
  });

  it('tells a student before the turn, and asks after they come back', async () => {
    jest.useFakeTimers();
    as('signedIn', 'student');
    const { client, rpc } = server(() => classGame('playing', 'player', [{ name: 'Olena', turn: 'ready', me: true }]), { leave_turn: () => null, back_to_turn: () => 4 });
    await renderClass(client);
    expect(screen.getByText(/Stay on this tab.*your teacher will see it/)).toBeInTheDocument();
    await click('Play now');
    await setHidden(true);
    expect(rpc).toHaveBeenCalledWith('leave_turn', { p_game: 'word-dice', p_kind: 'class', p_id: ID });
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    await setHidden(false);
    expect(screen.getByText(/away for 4 s.*your teacher will see this/)).toBeInTheDocument();
  });
});
