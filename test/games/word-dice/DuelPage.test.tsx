import type { SupabaseClient } from '@supabase/supabase-js';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { WordDice } from '../../../src/games/word-dice/WordDice';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const TILES = ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'];
const olena = { name: 'Olena', avatar: null };
const petro = { name: 'Petro', avatar: null };
const ready = { turn: 'ready' };
const done = (score: number, words: number) => ({ turn: 'done', score, words });

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;

/** A server with one duel; every word on the board counts one point per letter over two. */
const server = (duel: () => unknown, overrides: Handlers = {}) => {
  const found: string[] = [];
  const handlers: Handlers = {
    get_dice_duel: () => duel(),
    join_dice_duel: () => duel(),
    start_dice_duel_turn: () => ({ run: 'turn-1', tiles: TILES, seconds_left: 180, found: [], score: 0 }),
    submit_dice_word: ({ p_path }) => {
      const word = (p_path as number[]).map((i) => TILES[i]).join('');
      found.push(word);
      return { ok: true, word, points: word.length - 2, score: found.reduce((sum, w) => sum + w.length - 2, 0) };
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

const renderDuel = async (client: SupabaseClient | null) => {
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[`/word-dice?duel=${ID}`]}>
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

const as = (status: 'signedIn' | 'signedOut') => {
  useAppStore.setState({ auth: { status, account: status === 'signedIn' ? { id: 'u1', email: 'a@b.c' } : null } } as never);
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

describe('a dice duel', () => {
  it('lets its creator send the link, play the turn on the shared dice, then wait for the other player', async () => {
    jest.useFakeTimers();
    as('signedIn');
    let mine: unknown = ready;
    const { client, rpc } = server(() => ({ id: ID, status: 'open', me: 'creator', creator: olena, opponent: null, mine, theirs: { turn: 'none' } }));
    const writeText = jest.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    await renderDuel(client);

    expect(screen.getByText('Waiting for a friend')).toBeInTheDocument();
    expect(screen.getByTestId('duel-link')).toHaveValue(`http://localhost/?duel=${ID}`);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining('Olena%20challenges%20you'));
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Viber' })).not.toHaveAttribute('target');
    await click('Copy link');
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining(`?duel=${ID}`));
    expect(screen.getByText('Link copied.')).toBeInTheDocument();

    await click('Play your turn');
    expect(rpc).toHaveBeenCalledWith('start_dice_duel_turn', { p_duel: ID });
    await type('cat');
    expect(rpc).toHaveBeenCalledWith('submit_dice_word', { p_run: 'turn-1', p_path: [0, 1, 2] });
    mine = done(1, 1);
    await act(async () => {
      jest.advanceTimersByTime(181_000);
    });
    await act(async () => {});
    expect(screen.getByTestId('duel-waiting')).toBeInTheDocument();
    const reads = rpc.mock.calls.length;
    // No Refresh button: while it waits, the page reads the duel again by itself.
    await act(async () => {
      jest.advanceTimersByTime(15_000);
    });
    expect(rpc.mock.calls.length).toBeGreaterThan(reads);
    expect(screen.getByText('1 point · 1 word')).toBeInTheDocument();
    expect(screen.getByTestId('dice-word-list')).toHaveTextContent('cat');
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('reads the duel again at once when the server says it changed, and waits while the turn is on', async () => {
    as('signedIn');
    let opponent: unknown = null;
    const { client, rpc } = server(() => ({ id: ID, status: opponent ? 'ready' : 'open', me: 'creator', creator: olena, opponent, mine: ready, theirs: opponent ? ready : { turn: 'none' } }));
    await renderDuel(client);
    expect(screen.getByText('Waiting for a friend')).toBeInTheDocument();
    const reads = () => rpc.mock.calls.filter(([name]) => name === 'get_dice_duel').length;
    const before = reads();

    opponent = petro;
    await act(async () => useAppStore.getState().pingDuel('word-dice', 'another-duel'));
    expect(reads()).toBe(before);
    await act(async () => useAppStore.getState().pingDuel('word-dice', ID));
    expect(reads()).toBe(before + 1);
    expect(screen.queryByText('Waiting for a friend')).not.toBeInTheDocument();
    expect(screen.getAllByText(/Petro/).length).toBeGreaterThan(0);

    await click('Play your turn');
    await act(async () => useAppStore.getState().pingDuel('word-dice', ID));
    expect(reads()).toBe(before + 1);
  });

  it('ends a turn after asking: the server closes it, and the invited player sees the result on the duel page', async () => {
    as('signedIn');
    let ended = false;
    const { client, rpc } = server(
      () =>
        ended
          ? { id: ID, status: 'done', me: 'opponent', creator: olena, opponent: petro, mine: done(4, 3), theirs: done(9, 6), winner: 'them' }
          : { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: ready, theirs: { turn: 'done' } },
      {
        // The server takes a moment: the duel must not be read again before the turn is closed.
        end_dice_run: async () => {
          await new Promise((resolve) => setTimeout(resolve, 20));
          ended = true;
          return true;
        },
      },
    );
    await renderDuel(client);
    await click('Play your turn');
    await click('End game');
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('Your turn ends now');
    await click('End it');
    await act(() => new Promise((resolve) => setTimeout(resolve, 40)));
    expect(rpc).toHaveBeenCalledWith('end_dice_run', { p_run: 'turn-1' });
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('You lost this one.');
    expect(screen.getByTestId('duel-winner')).toHaveAttribute('data-outcome', 'lost');
    expect(screen.getByText('9 points · 6 words')).toBeInTheDocument();
    expect(screen.queryByText('Home page')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('says when copying the link fails', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'open', me: 'creator', creator: olena, opponent: null, mine: ready, theirs: { turn: 'none' } }));
    Object.assign(navigator, { clipboard: { writeText: jest.fn(async () => Promise.reject(new Error('denied'))) } });
    await renderDuel(client);
    await click('Copy link');
    expect(screen.getByText(/Couldn’t copy/)).toBeInTheDocument();
  });

  it('says why a student whose duels for today are used up didn’t join', async () => {
    as('signedIn');
    const open = () => ({ id: ID, status: 'open', me: null, creator: olena, opponent: null });
    const { client } = server(open, { join_dice_duel: () => ({ ...open(), daily_limit: 10 }) });
    await renderDuel(client);
    expect(screen.getByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
    expect(screen.queryByRole('button', { name: 'Play your turn' })).not.toBeInTheDocument();
  });

  it('joins a friend who opens the link signed in, and shows the winner once both have played', async () => {
    as('signedIn');
    const { client, rpc } = server(() => ({ id: ID, status: 'open', me: null, creator: olena, opponent: null }), {
      join_dice_duel: () => ({ id: ID, status: 'done', me: 'opponent', creator: olena, opponent: petro, mine: done(12, 7), theirs: done(9, 6), winner: 'me' }),
    });
    await renderDuel(client);
    expect(rpc).toHaveBeenCalledWith('join_dice_duel', { p_duel: ID });
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('You won!');
    expect(screen.getByTestId('duel-winner')).toHaveAttribute('data-outcome', 'won');
    expect(screen.getByText('Petro')).toBeInTheDocument();
    expect(screen.getByText('9 points · 6 words')).toBeInTheDocument();
    // The invited player's way out is Home only (Vadym): no round of their own, and no rematch until the creator starts one.
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('picks up a turn with the words found before', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: { turn: 'playing' }, theirs: done(3, 2) }), {
      start_dice_duel_turn: () => ({ run: 'turn-1', tiles: TILES, seconds_left: 90, found: ['cat'], score: 1 }),
    });
    await renderDuel(client);
    expect(screen.getByText('Playing now')).toBeInTheDocument();
    await click('Continue your turn');
    expect(screen.getByTestId('dice-time')).toHaveTextContent('1:30');
    expect(screen.getByTestId('dice-found')).toHaveTextContent('cat');
    expect(screen.getByTestId('dice-score')).toHaveTextContent('1');
  });

  it('says when a turn can’t start', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'ready', me: 'creator', creator: olena, opponent: petro, mine: ready, theirs: ready }), {
      start_dice_duel_turn: () => undefined,
    });
    await renderDuel(client);
    await click('Play your turn');
    expect(screen.getByRole('alert')).toHaveTextContent('Your turn couldn’t start');
  });

  it('asks a signed-out visitor to sign in', async () => {
    as('signedOut');
    const { client } = server(() => ({ id: ID, status: 'open', me: null, creator: olena, opponent: null }));
    await renderDuel(client);
    await click('Sign in');
    expect(useAppStore.getState().dialog).toBe('signIn');
  });

  it('lets a visitor play as a guest, shows guests as guests, and offers an account after the turn', async () => {
    jest.useFakeTimers();
    as('signedOut');
    let joined = false;
    let mine: unknown = ready;
    const ira = { name: 'Ira', avatar: null, guest: true };
    const { client, rpc } = server(
      () => (joined ? { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: ira, mine, theirs: ready } : { id: ID, status: 'open', me: null, creator: olena, opponent: null }),
      {
        set_guest_name: () => ira,
        join_dice_duel: () => {
          joined = true;
          return { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: ira, mine, theirs: ready };
        },
      },
    );
    const signInAnonymously = jest.fn(async () => {
      act(() => useAppStore.getState().setAuth('guest', { id: 'g1', email: '' }));
      return { data: {}, error: null };
    });
    Object.assign(client, { auth: { signInAnonymously } });
    await renderDuel(client);
    fireEvent.change(screen.getByRole('textbox', { name: 'Your name' }), { target: { value: 'Ira' } });
    await click('Play as a guest');
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('set_guest_name', { p_name: 'Ira' });
    expect(rpc).toHaveBeenCalledWith('join_dice_duel', { p_duel: ID });
    expect(screen.getByText('Ira (guest)')).toBeInTheDocument();
    expect(screen.queryByText('Create an account')).not.toBeInTheDocument();

    await click('Play your turn');
    mine = done(0, 0);
    await act(async () => {
      jest.advanceTimersByTime(181_000);
    });
    await act(async () => {});
    expect(screen.getByText(/Want to keep your results/)).toBeInTheDocument();
    await click('Create an account');
    expect(useAppStore.getState().dialog).toBe('signIn');
  });

  it('shows a visitor the result of a played duel, with a deleted player', async () => {
    as('signedOut');
    const { client } = server(() => ({
      id: ID,
      status: 'done',
      me: null,
      creator: { name: null, avatar: null, deleted: true },
      opponent: petro,
      sides: [done(4, 3), done(8, 5)],
      winner: 'opponent',
    }));
    await renderDuel(client);
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('The second player won.');
    expect(screen.getByText('Deleted player')).toBeInTheDocument();
    expect(screen.getByText('8 points · 5 words')).toBeInTheDocument();
  });

  it('tells a third player the duel is full', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'ready', me: null, creator: olena, opponent: { avatar: null } }));
    await renderDuel(client);
    expect(screen.getByText('This duel already has two players.')).toBeInTheDocument();
    expect(screen.getByText('Player')).toBeInTheDocument();
  });

  it('says when it expired', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'expired', me: 'creator', creator: olena, opponent: null, mine: ready, theirs: { turn: 'none' } }));
    await renderDuel(client);
    expect(screen.getByText('This duel has expired.')).toBeInTheDocument();
    expect(screen.getAllByText('Not played yet')).toHaveLength(1);
  });

  it('says when there is no such duel, or no server', async () => {
    as('signedIn');
    await renderDuel(server(() => null).client);
    expect(screen.getByText('This duel doesn’t exist.')).toBeInTheDocument();
  });

  it('has nothing to show without a server', async () => {
    await renderDuel(null);
    expect(screen.getByText('This duel doesn’t exist.')).toBeInTheDocument();
  });

  it('lets a player delete a waiting duel after asking, and offers nothing once it is decided', async () => {
    as('signedIn');
    let status = 'ready';
    const { client, rpc } = server(
      () => ({ id: ID, status, me: 'opponent', creator: olena, opponent: petro, mine: ready, theirs: { turn: 'ready' } }),
      { delete_duel: () => null },
    );
    await renderDuel(client);
    expect(screen.getByRole('heading', { name: /duel$/ })).toBeInTheDocument();
    await click('Delete');
    expect(screen.getByRole('dialog', { name: 'Delete this duel?' })).toHaveTextContent('The duel leaves your list');
    await act(async () => {
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    });
    expect(rpc).toHaveBeenCalledWith('delete_duel', { p_game: 'word-dice', p_duel: ID });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /duel$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    cleanup();
    status = 'expired';
    await renderDuel(client);
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });
});

describe('a dice duel whose reads fail or are slow', () => {
  const open = { id: ID, status: 'open', me: 'creator', creator: olena, opponent: null, mine: done(3, 1), theirs: { turn: 'none' } };
  const wait = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });

  it('tries again when the first read fails, instead of saying there is no such duel', async () => {
    jest.useFakeTimers();
    as('signedIn');
    let fail = true;
    const { client } = server(() => (fail ? undefined : open));
    await renderDuel(client);

    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load the duel. Trying again…');
    expect(screen.queryByText('This duel doesn’t exist.')).not.toBeInTheDocument();
    fail = false;
    await wait(4000);
    expect(screen.getByTestId('duel-waiting')).toBeInTheDocument();
  });

  it('keeps the page through a failed read and goes on reading', async () => {
    jest.useFakeTimers();
    as('signedIn');
    let fail = false;
    const { client, rpc } = server(() => (fail ? undefined : open));
    await renderDuel(client);
    fail = true;
    await wait(15_000);
    expect(screen.getByTestId('duel-waiting')).toBeInTheDocument();

    const reads = rpc.mock.calls.length;
    await wait(4000);
    expect(rpc.mock.calls.length).toBeGreaterThan(reads);
  });

  it('never offers the turn again once its clock has run out, however the next read goes', async () => {
    jest.useFakeTimers();
    as('signedIn');
    let reply: 'duel' | 'never' = 'duel';
    const duel = { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: ready, theirs: done(3, 1) };
    const { client } = server(() => (reply === 'duel' ? duel : new Promise(() => {})));
    await renderDuel(client);
    await click('Play your turn');
    reply = 'never';
    await wait(181_000);

    expect(screen.queryByRole('button', { name: 'Play your turn' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continue your turn' })).not.toBeInTheDocument();
  });
});

describe('leaving the game during a Word Dice duel turn', () => {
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

  it('gives the rule before the turn, asks after coming back, and the clock runs on', async () => {
    jest.useFakeTimers();
    as('signedIn');
    const { client, rpc } = server(() => ({ id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: ready, theirs: done(9, 6) }), {
      leave_turn: () => null,
      back_to_turn: () => 6,
    });
    await renderDuel(client);
    expect(screen.getByText(/Stay on this tab while you play/)).toBeInTheDocument();
    await click('Play your turn');
    await setHidden(true);
    expect(rpc).toHaveBeenCalledWith('leave_turn', { p_game: 'word-dice', p_kind: 'duel', p_id: ID });
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    await setHidden(false);
    expect(rpc).toHaveBeenCalledWith('back_to_turn', { p_game: 'word-dice', p_kind: 'duel', p_id: ID });
    expect(screen.getByRole('heading', { name: 'You left the game' })).toBeInTheDocument();
    expect(screen.getByText(/away for 6 s/)).toBeInTheDocument();
    await click('Continue');
    expect(screen.queryByRole('heading', { name: 'You left the game' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End game' })).toBeInTheDocument();
  });

  it('shows both players how often and how long each one left, next to the result', async () => {
    as('signedIn');
    const { client, rpc } = server(() => ({ id: ID, status: 'done', me: 'creator', creator: olena, opponent: petro, mine: done(12, 7), theirs: done(9, 6), winner: 'me' }), {
      duel_away: () => ({ creator: null, opponent: { times: 2, seconds: 14, gone: true } }),
    });
    await renderDuel(client);
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('duel_away', { p_game: 'word-dice', p_duel: ID });
    const note = screen.getByTestId('away-note');
    expect(note).toHaveTextContent('Left the game: 2× · 14 s');
    expect(note).toHaveTextContent('Left the game and didn’t come back');
    expect(note.closest('li')).toHaveTextContent('Petro');
  });
});
