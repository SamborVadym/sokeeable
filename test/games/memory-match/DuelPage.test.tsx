import type { SupabaseClient } from '@supabase/supabase-js';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { MemoryMatch } from '../../../src/games/memory-match/MemoryMatch';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const LAYOUT = [0, 8, 1, 9, 2, 10, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
const olena = { name: 'Olena', avatar: null };
const petro = { name: 'Petro', avatar: null };
const ready = { turn: 'ready' };
const done = (ms: number, wrong: number) => ({ turn: 'done', finished: true, ms, wrong });

type Handlers = Record<string, (args: Record<string, unknown>) => unknown>;

/** A server with one duel; flips run on the fixed layout (cards 2k and 2k + 1 are a pair). */
const server = (duel: () => unknown, overrides: Handlers = {}) => {
  let open: number | null = null;
  let found = 0;
  const handlers: Handlers = {
    get_memory_duel: () => duel(),
    join_memory_duel: () => duel(),
    start_memory_duel_turn: () => ({ run: 'turn-1', found: [] }),
    flip_memory_card: ({ p_card }) => {
      const index = p_card as number;
      const value = LAYOUT[index] as number;
      const face = { card: index, text: `w${index}`, lang: value < 8 ? 'en' : 'uk' };
      if (open === null) {
        open = index;
        return { ...face, pair: false };
      }
      const match = value % 8 === (LAYOUT[open] as number) % 8;
      open = null;
      if (match) found += 1;
      return { ...face, pair: true, match, done: found === 8, ...(found === 8 ? { ms: 25000, paced: true, best_ms: null, pairs: [{ en: 'tea', uk: 'чай' }] } : {}) };
    },
    ...overrides,
  };
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const data = handlers[name]?.(args);
    return data === undefined ? { data: null, error: { message: 'no' } } : { data, error: null };
  });
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const renderDuel = async (client: SupabaseClient | null) => {
  render(
    <LanguageContext value="en">
      <SupabaseContext value={client}>
        <MemoryRouter initialEntries={[`/memory-match?duel=${ID}`]}>
          <MemoryMatch />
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

describe('a memory duel', () => {
  it('lets its creator send the link, play the turn on the shared board, then wait for the other player', async () => {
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
    expect(rpc).toHaveBeenCalledWith('start_memory_duel_turn', { p_duel: ID });
    mine = done(25000, 1);
    for (let card = 0; card < 16; card += 1) {
      await act(async () => {
        fireEvent.click(screen.getByTestId(`card-${card}`));
      });
    }
    expect(await screen.findByTestId('duel-waiting')).toBeInTheDocument();
    const reads = rpc.mock.calls.length;
    // No Refresh button: the server's signal that the duel changed reads it again.
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    await act(async () => useAppStore.getState().pingDuel('memory-match', ID));
    expect(rpc.mock.calls.length).toBeGreaterThan(reads);
    expect(screen.getByText('25.0 s · 1 wrong pair')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Words on this board' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('ends a turn after asking: the server closes it, and the invited player sees the result on the duel page', async () => {
    as('signedIn');
    let ended = false;
    const { client, rpc } = server(
      () =>
        ended
          ? { id: ID, status: 'done', me: 'opponent', creator: olena, opponent: petro, mine: { turn: 'done', finished: false, ms: null, wrong: null }, theirs: done(25000, 2), winner: 'them' }
          : { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: ready, theirs: { turn: 'done' } },
      {
        end_memory_run: () => {
          ended = true;
          return true;
        },
      },
    );
    await renderDuel(client);
    await click('Play your turn');
    await click('End game');
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('Your turn ends unfinished');
    await click('End it');
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('end_memory_run', { p_run: 'turn-1' });
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('You lost this one.');
    expect(screen.getByTestId('duel-winner')).toHaveAttribute('data-outcome', 'lost');
    expect(screen.getByText('25.0 s · 2 wrong pairs')).toBeInTheDocument();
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
    const { client } = server(open, { join_memory_duel: () => ({ ...open(), daily_limit: 10 }) });
    await renderDuel(client);
    expect(screen.getByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
    expect(screen.queryByRole('button', { name: 'Play your turn' })).not.toBeInTheDocument();
  });

  it('joins a friend who opens the link signed in, and shows the winner once both have played', async () => {
    as('signedIn');
    const { client, rpc } = server(() => ({ id: ID, status: 'open', me: null, creator: olena, opponent: null }), {
      join_memory_duel: () => ({ id: ID, status: 'done', me: 'opponent', creator: olena, opponent: petro, mine: done(25000, 2), theirs: done(31200, 0), winner: 'me' }),
    });
    await renderDuel(client);
    expect(rpc).toHaveBeenCalledWith('join_memory_duel', { p_duel: ID });
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('You won!');
    expect(screen.getByTestId('duel-winner')).toHaveAttribute('data-outcome', 'won');
    expect(screen.getByText('Petro')).toBeInTheDocument();
    expect(screen.getByText('31.2 s · 0 wrong pairs')).toBeInTheDocument();
    // The invited player's way out is Home only (Vadym): no round of their own, and no rematch until the creator starts one.
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('picks up a turn with the cards found before', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: { turn: 'playing' }, theirs: { turn: 'done' } }), {
      start_memory_duel_turn: () => ({ run: 'turn-1', found: [{ card: 0, text: 'tea', lang: 'en' }, { card: 1, text: 'чай', lang: 'uk' }] }),
    });
    await renderDuel(client);
    expect(screen.getByText('Playing now')).toBeInTheDocument();
    await click('Continue your turn');
    expect(screen.getByTestId('card-0')).toHaveAttribute('data-state', 'matched');
    expect(screen.getByTestId('memory-pairs')).toHaveTextContent('1/8');
  });

  it('says when a turn can’t start', async () => {
    as('signedIn');
    const { client } = server(() => ({ id: ID, status: 'ready', me: 'creator', creator: olena, opponent: petro, mine: ready, theirs: { turn: 'ready' } }), {
      start_memory_duel_turn: () => undefined,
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
    as('signedOut');
    let joined = false;
    let mine: unknown = ready;
    const { client, rpc } = server(
      () =>
        joined
          ? { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: { name: 'Ira', avatar: null, guest: true }, mine, theirs: { turn: 'ready' } }
          : { id: ID, status: 'open', me: null, creator: olena, opponent: null },
      {
        set_guest_name: () => ({ name: 'Ira', avatar: null, guest: true }),
        join_memory_duel: () => {
          joined = true;
          return { id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: { name: 'Ira', avatar: null, guest: true }, mine, theirs: { turn: 'ready' } };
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
    expect(rpc).toHaveBeenCalledWith('join_memory_duel', { p_duel: ID });
    expect(screen.getByText('Ira (guest)')).toBeInTheDocument();
    expect(screen.queryByText('Create an account')).not.toBeInTheDocument();

    mine = done(31000, 0);
    await click('Play your turn');
    for (let card = 0; card < 16; card += 1) {
      await act(async () => {
        fireEvent.click(screen.getByTestId(`card-${card}`));
      });
    }
    await act(async () => {});
    expect(await screen.findByText(/Want to keep your results/)).toBeInTheDocument();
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
      sides: [{ turn: 'done', finished: false, ms: null, wrong: null }, done(40000, 3)],
      winner: 'opponent',
    }));
    await renderDuel(client);
    expect(screen.getByTestId('duel-winner')).toHaveTextContent('The second player won.');
    expect(screen.getByText('Deleted player')).toBeInTheDocument();
    expect(screen.getByText('Didn’t finish')).toBeInTheDocument();
  });

  it('tells a third player the duel is full, and anyone that it expired', async () => {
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
    expect(rpc).toHaveBeenCalledWith('delete_duel', { p_game: 'memory-match', p_duel: ID });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /duel$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    cleanup();
    status = 'expired';
    await renderDuel(client);
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('is played in its creator’s language: says which, and lists the words in it', async () => {
    as('signedIn');
    let mine: unknown = ready;
    const { client } = server(() => ({ id: ID, lang: 'es', status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine, theirs: { turn: 'ready' } }), {
      flip_memory_card: ({ p_card }) => {
        const index = p_card as number;
        const value = LAYOUT[index] as number;
        const last = index === 15;
        if (last) mine = done(20000, 0);
        return { card: index, text: value < 8 ? `w${index}` : `p${index}`, lang: value < 8 ? 'en' : 'es', pair: index % 2 === 1, match: true, done: last, ...(last ? { ms: 20000, paced: true, best_ms: null, pairs: [{ en: 'tea', uk: 'té' }] } : {}) };
      },
    });
    await renderDuel(client);
    expect(screen.getByTestId('duel-language')).toHaveTextContent('Cards: English and Spanish.');
    await click('Play your turn');
    for (let index = 0; index < 16; index += 1) {
      await act(async () => {
        fireEvent.click(screen.getByTestId(`card-${index}`));
      });
    }
    expect(await screen.findByText('té')).toHaveAttribute('lang', 'es');
  });
});


describe('a memory duel whose read fails', () => {
  it('tries again, instead of saying there is no such duel', async () => {
    jest.useFakeTimers();
    as('signedIn');
    let fail = true;
    const { client } = server(() => (fail ? undefined : { id: ID, status: 'expired', me: 'creator', creator: olena, opponent: null, mine: ready, theirs: { turn: 'none' } }));
    await renderDuel(client);
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load the duel. Trying again…');

    fail = false;
    await act(async () => {
      jest.advanceTimersByTime(4000);
    });
    expect(screen.getByText('This duel has expired.')).toBeInTheDocument();
  });
});

describe('leaving the game during a Memory Match duel turn', () => {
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
    const { client, rpc } = server(() => ({ id: ID, status: 'ready', me: 'opponent', creator: olena, opponent: petro, mine: ready, theirs: done(31200, 0) }), {
      leave_turn: () => null,
      back_to_turn: () => 6,
    });
    await renderDuel(client);
    expect(screen.getByText(/Stay on this tab while you play/)).toBeInTheDocument();
    await click('Play your turn');
    await setHidden(true);
    expect(rpc).toHaveBeenCalledWith('leave_turn', { p_game: 'memory-match', p_kind: 'duel', p_id: ID });
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    await setHidden(false);
    expect(rpc).toHaveBeenCalledWith('back_to_turn', { p_game: 'memory-match', p_kind: 'duel', p_id: ID });
    expect(screen.getByRole('heading', { name: 'You left the game' })).toBeInTheDocument();
    expect(screen.getByText(/away for 6 s/)).toBeInTheDocument();
    await click('Continue');
    expect(screen.queryByRole('heading', { name: 'You left the game' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'End game' })).toBeInTheDocument();
  });

  it('shows both players how often and how long each one left, next to the result', async () => {
    as('signedIn');
    const { client, rpc } = server(() => ({ id: ID, status: 'done', me: 'creator', creator: olena, opponent: petro, mine: done(25000, 2), theirs: done(31200, 0), winner: 'me' }), {
      duel_away: () => ({ creator: null, opponent: { times: 2, seconds: 14, gone: true } }),
    });
    await renderDuel(client);
    await act(async () => {});
    expect(rpc).toHaveBeenCalledWith('duel_away', { p_game: 'memory-match', p_duel: ID });
    const note = screen.getByTestId('away-note');
    expect(note).toHaveTextContent('Left the game: 2× · 14 s');
    expect(note).toHaveTextContent('Left the game and didn’t come back');
    expect(note.closest('li')).toHaveTextContent('Petro');
  });
});
