import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { WordBuilder } from '../../../../src/games/word-builder/WordBuilder';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';
import { useAppStore } from '../../../../src/store/appStore';

const ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const DUEL = {
  id: ID,
  status: 'ready',
  me: 'opponent',
  deadline: '2026-12-17T10:00:00Z',
  creator: { name: 'Ann_A', avatar: 'u1/a.webp' },
  opponent: { name: null, avatar: null },
  mine: { turn: 'ready' },
  theirs: { turn: 'done' },
};
const START = { session: 's-1', big_word: 'trouble', possible: 3, minutes: 3, min_length: 3, seconds_left: 180, found: [], day: null, number: null, counted: false };
const RESULT = { session: 's-1', found: ['rot'], answers: [{ word: 'rot', uk: null }], day: null, number: null, counted: false };

type Replies = Record<string, () => unknown>;

const clientWith = (replies: Replies) => {
  const rpc = jest.fn(async (name: string, _args?: unknown) => {
    const reply = replies[name];
    const data = reply ? reply() : new Error('none');
    return data instanceof Error ? { data: null, error: { message: data.message } } : { data, error: null };
  });
  const storage = { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }) }) };
  return { rpc, client: { rpc, storage } as unknown as SupabaseClient };
};

const Where = () => <output data-testid="where">{useLocation().pathname}</output>;

const renderAt = (path: string, client: SupabaseClient | null) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SupabaseContext value={client}>
        <Routes>
          <Route path="/word-builder/*" element={<WordBuilder />} />
        </Routes>
        <Where />
      </SupabaseContext>
    </MemoryRouter>,
  );

/** The saved sign-in is read and there is none: a duel page reads only once that is known. */
const visit = () => act(() => useAppStore.getState().setAuth('signedOut', null));

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u2', email: 'me@example.com' }));

describe('duels in Word Builder', () => {
  it('plays your turn on the hidden word, then waits for the other player', async () => {
    signIn();
    const user = userEvent.setup();
    let duel: unknown = DUEL;
    const { rpc, client } = clientWith({
      join_duel: () => duel,
      start_duel_turn: () => START,
      submit_word: () => 'ok',
      finish_session: () => RESULT,
    });
    renderAt(`/word-builder/duel/${ID}`, client);
    expect(await screen.findByText('Ann_A challenges you!')).toBeInTheDocument();
    expect(screen.queryByText(/trouble/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start your turn' }));
    const input = await screen.findByRole('textbox', { name: 'Your word' });
    expect(rpc).toHaveBeenCalledWith('start_duel_turn', { p_duel: ID });
    await user.type(input, 'rot{Enter}');
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('submit_word', { p_session: 's-1', p_word: 'rot' }));
    duel = { ...DUEL, mine: { turn: 'done', score: 1, words: ['rot'], longest: 3 }, theirs: { turn: 'ready' } };
    await user.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('you go back to the duel page');
    await user.click(screen.getByRole('button', { name: 'End it' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('finish_session', { p_session: 's-1' }));
    expect(screen.queryByTestId('challenge')).not.toBeInTheDocument();

    // Once the database has the turn, the duel page is back: your words, and the other side hasn't played yet.
    expect(await screen.findByTestId('duel-waiting')).toHaveTextContent('You found 1 word. Waiting for Ann_A to play.');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(within(screen.getByTestId('duel-result')).getByText('rot')).toBeInTheDocument();
    expect(screen.getByText('Hasn’t played yet')).toBeInTheDocument();
    duel = { ...DUEL, status: 'done', mine: { turn: 'done', score: 1 }, theirs: { turn: 'done', score: 3 }, winner: 'them', big_word: 'trouble' };
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    act(() => useAppStore.getState().pingDuel('word-builder', ID));
    expect(await screen.findByText('You lost this one.')).toBeInTheDocument();
    expect(screen.getByTestId('duel-winner')).toHaveAttribute('data-outcome', 'lost');
    const mine = screen.getByRole('region', { name: 'You' });
    expect(mine).toHaveTextContent('1');
    expect(screen.getByRole('region', { name: 'Ann_A' })).toHaveTextContent('3');
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
    // The same way out as every duel page: the invited player gets Home only.
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('has no settings on a duel’s pages, even when they were left open', async () => {
    signIn();
    const user = userEvent.setup();
    const { client } = clientWith({ join_duel: () => DUEL });
    const Go = () => {
      const navigate = useNavigate();
      return (
        <button type="button" onClick={() => void navigate(`/word-builder/duel/${ID}`)}>
          open duel
        </button>
      );
    };
    render(
      <MemoryRouter initialEntries={['/word-builder']}>
        <SupabaseContext value={client}>
          <Routes>
            <Route path="/word-builder/*" element={<WordBuilder />} />
          </Routes>
          <Go />
        </SupabaseContext>
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: 'Settings' }));
    await user.click(screen.getByRole('button', { name: 'open duel' }));
    expect(await screen.findByText('Ann_A challenges you!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
  });

  it('shows the player who finishes last who won, with both scores, as soon as the turn is saved', async () => {
    signIn();
    const user = userEvent.setup();
    let duel: unknown = DUEL;
    const { client } = clientWith({
      join_duel: () => duel,
      start_duel_turn: () => START,
      submit_word: () => 'ok',
      finish_session: () => RESULT,
    });
    renderAt(`/word-builder/duel/${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Start your turn' }));
    await user.type(await screen.findByRole('textbox', { name: 'Your word' }), 'rot{Enter}');
    duel = {
      ...DUEL,
      status: 'done',
      mine: { turn: 'done', score: 4, words: ['rot'], longest: 3 },
      theirs: { turn: 'done', score: 2, words: ['tub'], longest: 3 },
      winner: 'me',
      big_word: 'trouble',
    };
    await user.click(screen.getByRole('button', { name: 'End game' }));
    await user.click(screen.getByRole('button', { name: 'End it' }));
    expect(await screen.findByText('You won!')).toBeInTheDocument();
    expect(screen.getByTestId('duel-score')).toHaveTextContent('You 4 : 2 Ann_A');
    expect(within(screen.getByRole('region', { name: 'Ann_A' })).getByText('tub')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play again' })).not.toBeInTheDocument();
  });

  it('shows the creator the link to send, and the outcomes', async () => {
    signIn();
    const user = userEvent.setup();
    let duel: unknown = { ...DUEL, me: 'creator', status: 'open', opponent: null, mine: { turn: 'done', score: 2 }, theirs: { turn: 'none' } };
    const { client } = clientWith({ join_duel: () => duel });
    const { unmount } = renderAt(`/word-builder/duel/${ID}`, client);
    expect(await screen.findByText('Your duel')).toBeInTheDocument();
    expect(screen.getByTestId('duel-waiting')).toHaveTextContent(/first person to open it/);
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByLabelText('Duel link')).toHaveValue(`https://samborvadym.github.io/sokeeable/word-builder/duel/${ID}`);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining('Ann_A%20challenges%20you'));
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(await screen.findByText('Link copied. Paste it in a chat.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toContain(`/duel/${ID}`);
    unmount();

    for (const [winner, text] of [['me', 'You won!'], ['draw', 'It’s a draw!'], ['creator', 'This duel is over.']] as const) {
      duel = { ...DUEL, status: 'done', winner, mine: { turn: 'done', score: 2 }, theirs: { turn: 'done', score: 2 } };
      const view = renderAt(`/word-builder/duel/${ID}`, client);
      expect(await screen.findByText(text)).toBeInTheDocument();
      view.unmount();
    }
  });

  it('lets the maker delete a duel nobody joined, after asking once more', async () => {
    signIn();
    const user = userEvent.setup();
    let deleted: unknown = new Error('joined');
    const { client, rpc } = clientWith({
      join_duel: () => ({ ...DUEL, me: 'creator', status: 'open', opponent: null, mine: { turn: 'done', score: 2 }, theirs: { turn: 'none' } }),
      delete_duel: () => deleted,
    });
    renderAt(`/word-builder/duel/${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('dialog', { name: 'Delete this duel?' })).toHaveTextContent('Nobody has joined it yet');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The duel couldn’t be deleted.');
    deleted = null;
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/word-builder$/));
    expect(rpc).toHaveBeenCalledWith('delete_duel', { p_game: 'word-builder', p_duel: ID });
  });

  it('lets a player take a joined duel out of their list, and offers nothing once it is over', async () => {
    signIn();
    const { client } = clientWith({
      join_duel: () => ({ ...DUEL, me: 'opponent', status: 'ready', mine: { turn: 'ready' }, theirs: { turn: 'done' } }),
    });
    const user = userEvent.setup();
    const view = renderAt(`/word-builder/duel/${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('The duel leaves your list');
    view.unmount();
    const done = clientWith({ join_duel: () => ({ ...DUEL, status: 'done', winner: 'me', mine: { turn: 'done', score: 2 }, theirs: { turn: 'done', score: 1 } }) });
    renderAt(`/word-builder/duel/${ID}`, done.client);
    expect(await screen.findByText('You won!')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('lets a visitor play as a guest under their name', async () => {
    visit();
    const user = userEvent.setup();
    let guestsOn = false;
    const { rpc, client } = clientWith({
      get_duel: () => ({ ...DUEL, me: null, mine: null, theirs: null }),
      join_duel: () => DUEL,
      set_guest_name: () => ({ name: 'Olena', avatar: null, guest: true }),
    });
    const signInAnonymously = jest.fn(async () => {
      if (!guestsOn) return { data: {}, error: { code: 'anonymous_provider_disabled', message: 'off' } };
      act(() => useAppStore.getState().setAuth('guest', { id: 'g1', email: '' }));
      return { data: {}, error: null };
    });
    Object.assign(client, { auth: { signInAnonymously } });
    renderAt(`/word-builder/duel/${ID}`, client);
    const play = await screen.findByRole('button', { name: 'Play as a guest' });
    await user.click(play);
    expect(screen.getByRole('alert')).toHaveTextContent('Type your name');
    expect(screen.getByRole('textbox', { name: 'Your name' })).toHaveAttribute('aria-invalid', 'true');
    await user.type(screen.getByRole('textbox', { name: 'Your name' }), '<b>');
    await user.click(play);
    expect(screen.getByRole('alert')).toHaveTextContent('Use letters');
    await user.clear(screen.getByRole('textbox', { name: 'Your name' }));
    await user.type(screen.getByRole('textbox', { name: 'Your name' }), ' Olena ');
    await user.click(play);
    expect(await screen.findByRole('alert')).toHaveTextContent('isn’t available right now');
    expect(signInAnonymously).toHaveBeenCalledTimes(1);

    guestsOn = true;
    await user.click(play);
    expect(await screen.findByRole('button', { name: 'Start your turn' })).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('set_guest_name', { p_name: 'Olena' });
    expect(rpc).toHaveBeenCalledWith('join_duel', { p_duel: ID });
  });

  it('offers a guest an account once the duel is over', async () => {
    act(() => useAppStore.getState().setAuth('guest', { id: 'g1', email: '' }));
    const user = userEvent.setup();
    const { client } = clientWith({
      join_duel: () => ({ ...DUEL, status: 'done', winner: 'me', mine: { turn: 'done', score: 3 }, theirs: { turn: 'done', score: 1 } }),
    });
    renderAt(`/word-builder/duel/${ID}`, client);
    expect(await screen.findByText('You won!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(useAppStore.getState().dialog).toBe('signIn');
  });

  it('offers a guest an account right after their turn, before the other player has played', async () => {
    act(() => useAppStore.getState().setAuth('guest', { id: 'g1', email: '' }));
    const { client } = clientWith({
      join_duel: () => ({ ...DUEL, mine: { turn: 'done', score: 3 }, theirs: { turn: 'ready' } }),
    });
    renderAt(`/word-builder/duel/${ID}`, client);
    expect(await screen.findByRole('button', { name: 'Create an account' })).toBeInTheDocument();
    expect(screen.getByTestId('duel-waiting')).toBeInTheDocument();
  });

  it('asks a visitor to sign in, and says when a duel is taken, expired, missing or unreadable', async () => {
    visit();
    const user = userEvent.setup();
    const { rpc, client } = clientWith({ get_duel: () => ({ ...DUEL, me: null, mine: null, theirs: null }) });
    const visitor = renderAt(`/word-builder/duel/${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Sign in to play' }));
    expect(useAppStore.getState().dialog).toBe('signIn');
    expect(rpc).toHaveBeenCalledWith('get_duel', { p_duel: ID });
    visitor.unmount();

    signIn();
    const cases: [unknown, string | RegExp][] = [
      [{ ...DUEL, me: null, mine: null, theirs: null }, 'This duel already has two players.'],
      [{ ...DUEL, status: 'open', me: null, opponent: null, mine: null, theirs: null, daily_limit: 10 }, /students can play up to 10 new duels a day/],
      [{ ...DUEL, status: 'expired' }, 'This duel has expired.'],
      [null, 'This duel doesn’t exist. Check the link.'],
      [new Error('offline'), 'Couldn’t load the duel. Trying again…'],
    ];
    for (const [reply, text] of cases) {
      const view = renderAt(`/word-builder/duel/${ID}`, clientWith({ join_duel: () => reply }).client);
      expect(await screen.findByText(text)).toBeInTheDocument();
      view.unmount();
    }
    renderAt(`/word-builder/duel/${ID}`, null);
    expect(await screen.findByText('Duels are not available right now.')).toBeInTheDocument();
  });

  it('says when a turn can’t start, and resumes a running one', async () => {
    signIn();
    const user = userEvent.setup();
    const { client } = clientWith({ join_duel: () => ({ ...DUEL, mine: { turn: 'playing' } }), start_duel_turn: () => new Error('no') });
    renderAt(`/word-builder/duel/${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Continue your turn' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not start your turn.');
  });

  it('challenges a friend from the start screen', async () => {
    signIn();
    const user = userEvent.setup();
    let created: unknown = new Error('too many');
    const { client } = clientWith({ create_duel: () => created, join_duel: () => ({ ...DUEL, me: 'creator', status: 'open', opponent: null, mine: { turn: 'ready' } }) });
    renderAt('/word-builder', client);
    await user.click(await screen.findByRole('button', { name: 'Challenge a friend' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/up to 20 a day/);
    created = ID;
    await user.click(screen.getByRole('button', { name: 'Challenge a friend' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`/word-builder/duel/${ID}`));
    expect(await screen.findByRole('button', { name: 'Start your turn' })).toBeInTheDocument();
  });

  it('says on the start screen why “Start a new duel” made no duel', async () => {
    signIn();
    const rpc = jest.fn(async () => ({ data: null, error: { message: 'daily duel limit', details: '10' } }));
    renderAt('/word-builder?play=duel', { rpc, storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) } } as unknown as SupabaseClient);
    expect(await screen.findByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/word-builder$/);
  });

  it('challenges a friend from the start screen, or says today’s duels are used up', async () => {
    signIn();
    const user = userEvent.setup();
    const rpc = jest.fn(async () => ({ data: null, error: { message: 'daily duel limit', details: '10' } }));
    renderAt('/word-builder', { rpc, storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }) }) } } as unknown as SupabaseClient);
    await user.click(await screen.findByRole('button', { name: 'Challenge a friend' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('students can play up to 10 new duels a day');
  });

  it('makes a new duel at once when opened from a “Start a new duel” button', async () => {
    signIn();
    const { client, rpc } = clientWith({ create_duel: () => ID, join_duel: () => ({ ...DUEL, me: 'creator', status: 'open', opponent: null, mine: { turn: 'ready' } }) });
    renderAt('/word-builder?play=duel', client);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(`/word-builder/duel/${ID}`));
    expect(rpc.mock.calls.filter(([name]) => name === 'create_duel')).toHaveLength(1);
    // The new duel's lobby shows, with the invite cards at the lobby's full width (they don't change size).
    expect(await screen.findByRole('button', { name: 'Start your turn' })).toBeInTheDocument();
    expect(screen.getByTestId('duel-invite-by-name')).toHaveClass('w-full');
    expect(screen.getByTestId('duel-invite')).toHaveClass('w-full');
  });

  it('starts today’s daily word at once when opened from a “Play today’s challenge” button', async () => {
    renderAt('/word-builder?play=daily', null);
    expect(await screen.findByRole('textbox', { name: 'Your word' })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('3:00');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/word-builder$/);
  });

  it('starts one round by a leaderboard’s rules, keeping the player’s own settings', async () => {
    const user = userEvent.setup();
    renderAt('/word-builder?play=round&minutes=1&min=5', null);
    expect(await screen.findByRole('timer')).toHaveTextContent('1:00');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/word-builder$/);
    await user.click(screen.getByRole('button', { name: 'End game' }));
    await user.click(screen.getByRole('button', { name: 'End it' }));
    await user.click(screen.getByRole('button', { name: 'Play again' }));
    // A new round starts at once, by the player's own settings.
    expect(await screen.findByRole('timer')).toHaveTextContent('3:00');
  });

  it('starts a round by the player’s own settings when the address asks for a plain round (the league’s button)', async () => {
    renderAt('/word-builder?play=round', null);
    expect(await screen.findByRole('timer')).toHaveTextContent('3:00');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/word-builder$/);
  });

  it('shows both players side by side, with no rematch, refresh or round for the invited player once the duel is over', async () => {
    signIn();
    const duel = {
      ...DUEL,
      status: 'done',
      winner: 'me',
      big_word: 'trouble',
      mine: { turn: 'done', score: 2, words: ['rot', 'tub'], longest: 3 },
      theirs: { turn: 'done', score: 1, words: ['rot'], longest: 3 },
    };
    const { client } = clientWith({ join_duel: () => duel });
    renderAt(`/word-builder/duel/${ID}`, client);
    const mine = await screen.findByRole('region', { name: 'You' });
    expect(within(mine).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['rot', 'tub']);
    expect(within(screen.getByRole('region', { name: 'Ann_A' })).getByRole('listitem')).toHaveTextContent('rot');
    expect(screen.getByText('Grey: 1 word you both found.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Rematch|Refresh/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });

  it('says when the other player didn’t play in time', async () => {
    signIn();
    const duel = { ...DUEL, status: 'done', winner: 'me', mine: { turn: 'done', score: 2, words: ['rot', 'tub'] }, theirs: { turn: 'ready' } };
    const { client } = clientWith({ join_duel: () => duel });
    renderAt(`/word-builder/duel/${ID}`, client);
    expect(await within(await screen.findByRole('region', { name: 'Ann_A' })).findByText('Didn’t play in time')).toBeInTheDocument();
    expect(screen.queryByText(/both found/)).not.toBeInTheDocument();
  });

  it('tells a visitor who won a finished duel and asks players to sign in for the details', async () => {
    visit();
    const duel = { ...DUEL, me: null, status: 'done', winner: 'creator', mine: null, theirs: null, big_word: 'trouble' };
    const { client } = clientWith({ get_duel: () => duel });
    const view = renderAt(`/word-builder/duel/${ID}`, client);
    expect(await screen.findByText('Ann_A won this duel.')).toBeInTheDocument();
    expect(screen.getByText(/Sign in to see both players/)).toBeInTheDocument();
    expect(screen.queryByTestId('duel-result')).not.toBeInTheDocument();
    view.unmount();

    signIn();
    const { client: other } = clientWith({ join_duel: () => ({ ...duel, winner: 'opponent', opponent: { name: null, avatar: null } }) });
    renderAt(`/word-builder/duel/${ID}`, other);
    expect(await screen.findByText('A friend won this duel.')).toBeInTheDocument();
    expect(screen.queryByText(/Sign in to see both players/)).not.toBeInTheDocument();
  });
});

describe('the end of a Word Builder duel turn', () => {
  it('shows that the turn is being saved, never a solo end screen, and keeps asking until it is', async () => {
    jest.useFakeTimers();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    signIn();
    let saved = false;
    const { client } = clientWith({ join_duel: () => DUEL, start_duel_turn: () => START, finish_session: () => (saved ? RESULT : new Error('offline')) });
    renderAt(`/word-builder/duel/${ID}`, client);
    await user.click(await screen.findByRole('button', { name: 'Start your turn' }));
    await user.click(await screen.findByRole('button', { name: 'End game' }));
    await user.click(screen.getByRole('button', { name: 'End it' }));

    // Well past the retries of a solo round.
    for (let tries = 0; tries < 8; tries += 1) {
      await act(async () => {
        jest.advanceTimersByTime(2000);
      });
    }
    expect(screen.getByText('Saving your turn…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play again' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();

    saved = true;
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(await screen.findByText('Ann_A challenges you!')).toBeInTheDocument();
    jest.useRealTimers();
  });
});

describe('leaving the game during a Word Builder duel turn', () => {
  let hidden = false;
  const setHidden = (value: boolean) =>
    act(() => {
      hidden = value;
      document.dispatchEvent(new Event('visibilitychange'));
    });
  beforeAll(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  });
  afterEach(() => {
    hidden = false;
    jest.restoreAllMocks();
  });

  it('gives the rule before the turn and asks after coming back', async () => {
    signIn();
    const user = userEvent.setup();
    const { rpc, client } = clientWith({ join_duel: () => DUEL, start_duel_turn: () => START, leave_turn: () => null, back_to_turn: () => 9 });
    renderAt(`/word-builder/duel/${ID}`, client);
    expect(await screen.findByText(/Stay on this tab while you play/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start your turn' }));
    await screen.findByRole('textbox', { name: 'Your word' });
    let now = Date.now();
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    setHidden(true);
    expect(rpc).toHaveBeenCalledWith('leave_turn', { p_game: 'word-builder', p_kind: 'duel', p_id: ID });
    now += 9000;
    setHidden(false);
    expect(rpc).toHaveBeenCalledWith('back_to_turn', { p_game: 'word-builder', p_kind: 'duel', p_id: ID });
    expect(screen.getByText(/away for 9 s/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.queryByText(/away for 9 s/)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Your word' })).toBeInTheDocument();
  });

  it('shows each player’s time away next to their result', async () => {
    signIn();
    const duel = { ...DUEL, status: 'done', mine: { turn: 'done', score: 1, words: ['rot'] }, theirs: { turn: 'done', score: 3, words: [] }, winner: 'them' };
    const { client } = clientWith({ join_duel: () => duel, duel_away: () => ({ creator: { times: 1, seconds: 20, gone: false }, opponent: null }) });
    renderAt(`/word-builder/duel/${ID}`, client);
    const note = await screen.findByTestId('away-note');
    expect(note).toHaveTextContent('Left the game: 1× · 20 s');
    expect(within(screen.getByRole('region', { name: 'Ann_A' })).getByTestId('away-note')).toBe(note);
  });
});
