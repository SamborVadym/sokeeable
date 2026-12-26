import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../../src/App';
import { useAppStore } from '../../src/store/appStore';
import { fakeSupabase } from '../mocks/fakeSupabase';

type Args = { p_game?: string; p_period?: string; p_a?: number; p_b?: number; p_day?: string | null; p_limit?: number };

const BOARD = {
  total: 3,
  top: [
    { place: 1, name: 'Olena_K', avatar: 'u1/a.webp', score: 12, me: false },
    { place: 2, name: null, avatar: null, score: 9, me: false },
  ],
  me: null,
};

const withRpc = (reply: (args: Args) => unknown, signedIn = false) => {
  const fake = fakeSupabase(signedIn ? { session: { user: { id: 'u1', email: 'me@example.com' } } } : {});
  const rpc = jest.fn(async (_name: string, args: Args) => {
    const data = reply(args);
    return data instanceof Error ? { data: null, error: { message: data.message } } : { data, error: null };
  });
  return { fake, rpc, client: { ...fake.client, rpc } as unknown as SupabaseClient };
};

const renderStats = (client: SupabaseClient | null, path = '/stats') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App client={client} />
    </MemoryRouter>,
  );

beforeEach(() => useAppStore.getState().adoptSettings({ language: 'en' }));

describe('the Statistics page', () => {
  it('says when there are no leaderboards', async () => {
    renderStats(null);
    expect(await screen.findByRole('heading', { level: 1, name: 'Statistics' })).toBeInTheDocument();
    expect(screen.getByText('Leaderboards are not available right now.')).toBeInTheDocument();
  });

  it('is in the menu only for a signed-in player', async () => {
    const visitor = withRpc(() => BOARD);
    const { unmount } = renderStats(visitor.client, '/');
    expect(await screen.findByRole('link', { name: 'Games' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Statistics' })).not.toBeInTheDocument();
    unmount();
    const player = withRpc(() => BOARD, true);
    renderStats(player.client, '/');
    await userEvent.click(await screen.findByRole('link', { name: 'Statistics' }));
    // react-router renders a navigation as a transition, so the new page can come a moment after the click.
    expect(await screen.findByRole('heading', { level: 1, name: 'Statistics' })).toBeInTheDocument();
  });

  it('asks a signed-out visitor to sign in instead of showing the boards', async () => {
    const { rpc, client } = withRpc(() => BOARD);
    renderStats(client);
    expect(await screen.findByText(/Leaderboards and weekly leagues are for players with an account/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Word Builder: most words in a round' })).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalledWith('leaderboard', expect.anything());
    expect(screen.getByRole('link', { name: 'Choose a game' })).toHaveAttribute('href', '/games');
    await userEvent.click(within(screen.getByRole('main')).getByRole('button', { name: 'Sign in' }));
    expect(useAppStore.getState().dialog).toBe('signIn');
  });

  it('has a Back button: the home page when opened directly, the previous page otherwise', async () => {
    renderStats(null);
    await userEvent.click(await screen.findByRole('button', { name: '← Back' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Learn English by playing' })).toBeInTheDocument();
  });

  it('goes back to the previous page', async () => {
    render(
      <MemoryRouter initialEntries={['/word-builder', '/stats']} initialIndex={1}>
        <App />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole('button', { name: '← Back' }));
    // The app never saw what came before the game page (as after a reload), so its back link leads to the Games page.
    expect(await screen.findByRole('link', { name: '← Back' })).toHaveAttribute('href', '/games');
  });

  it('shows each game’s board, with tabs and filters', async () => {
    const { rpc, client } = withRpc((args) => (args.p_game === 'typing-test' && args.p_a === 30 ? { total: 0, top: [], me: null } : BOARD), true);
    renderStats(client);
    const words = await screen.findByRole('region', { name: 'Word Builder: most words in a round' });
    expect(await within(words).findByText('Olena_K')).toBeInTheDocument();
    expect(within(words).getByText('Player')).toBeInTheDocument();
    expect(within(words).getByText('12 words')).toBeInTheDocument();
    expect(within(words).getByRole('link', { name: 'Play to get on the board' })).toHaveAttribute('href', '/word-builder?play=round&minutes=3&min=3');
    expect(words.querySelector('img')).toHaveAttribute('src', 'https://cdn.test/avatars/u1/a.webp');
    expect(rpc).toHaveBeenCalledWith('leaderboard', { p_game: 'word-builder', p_period: 'all', p_a: 3, p_b: 3, p_limit: 10 });

    await userEvent.click(within(words).getByRole('button', { name: 'Today' }));
    expect(within(words).getByRole('button', { name: 'Today' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.selectOptions(within(words).getByLabelText('Round'), '5 min');
    await userEvent.selectOptions(within(words).getByLabelText('Shortest word'), 'from 4 letters');
    await waitFor(() => expect(rpc).toHaveBeenLastCalledWith('leaderboard', { p_game: 'word-builder', p_period: 'today', p_a: 5, p_b: 4, p_limit: 10 }));

    const typing = screen.getByRole('region', { name: 'Typing Speed Test: fastest speed' });
    expect(within(typing).queryByLabelText('Shortest word')).not.toBeInTheDocument();
    await userEvent.selectOptions(within(typing).getByLabelText('Test'), '30 s');
    expect(await within(typing).findByText('No results here yet. Be the first!')).toBeInTheDocument();
  });

  it('shows your place, how it changed, and how much more passes the next player', async () => {
    const { client } = withRpc((args) =>
      args.p_game === 'typing-test'
        ? { total: 5, top: [{ place: 1, name: 'Me', avatar: null, score: 70, me: true }], me: { place: 1, score: 70, above: null, change: -1 } }
        : { ...BOARD, me: { place: 3, score: 8, above: 9, change: 2 } },
      true,
    );
    renderStats(client);
    const words = await screen.findByRole('region', { name: 'Word Builder: most words in a round' });
    expect(await within(words).findByText('You are #3 of 3')).toBeInTheDocument();
    expect(within(words).getByText(/up 2 this week/)).toBeInTheDocument();
    expect(within(words).getByRole('link', { name: 'Climb the ranking: 2 more to pass #2' })).toBeInTheDocument();
    const typing = screen.getByRole('region', { name: 'Typing Speed Test: fastest speed' });
    expect(await within(typing).findByText('(you)')).toBeInTheDocument();
    expect(within(typing).getByText(/down 1 this week/)).toBeInTheDocument();
    expect(within(typing).getByRole('link', { name: 'Keep your first place: play again' })).toHaveAttribute('href', '/typing-speed-test?seconds=60&play=round');
  });

  it('says when a signed-in player has no result, and when a board fails', async () => {
    const { client } = withRpc((args) => (args.p_game === 'typing-test' ? new Error('offline') : { total: 0, top: [], me: null }), true);
    renderStats(client);
    expect(await screen.findAllByText('You have no result on this board yet.')).toHaveLength(12);
    const traps = screen.getByRole('region', { name: 'English Traps: longest streak without mistakes' });
    expect(within(traps).queryByRole('combobox')).not.toBeInTheDocument();
    expect(within(traps).getByRole('link', { name: 'Play to get on the board' })).toHaveAttribute('href', '/english-traps?play=round');
    const quiz = screen.getByRole('region', { name: 'Grammar Quiz: longest streak without mistakes' });
    expect(within(quiz).queryByRole('combobox')).not.toBeInTheDocument();
    expect(within(quiz).getByRole('link', { name: 'Play to get on the board' })).toHaveAttribute('href', '/grammar-quiz?play=round');
    const groups = screen.getByRole('region', { name: 'Word Groups: most points' });
    expect(within(groups).getByText('Each group found is 2 points on Easy and 3 on Hard.')).toBeInTheDocument();
    expect(within(groups).getByRole('link', { name: 'Play to get on the board' })).toHaveAttribute('href', '/word-groups?play=round');
    expect(within(traps).queryByText(/points/)).not.toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the board.');
  });

  it('shows a points board’s scores in points', async () => {
    const { client } = withRpc(() => BOARD, true);
    renderStats(client);
    const guess = await screen.findByRole('region', { name: 'Guess the Word: most points' });
    expect(await within(guess).findByText('Olena_K')).toBeInTheDocument();
    expect(within(guess).getAllByText(/\d+ points/).length).toBeGreaterThan(0);
  });

  describe('today’s challenge', () => {
    const DAILY = { ...BOARD, day: '2026-12-16', number: 4 };

    it('shows the day’s best players on the home page and asks a visitor to sign in and play', async () => {
      const { rpc, client } = withRpc((args) => ('p_day' in args ? DAILY : BOARD));
      renderStats(client, '/');
      const daily = await screen.findByRole('region', { name: 'Today’s challenge: Daily #4' });
      expect(within(daily).getByText('Olena_K')).toBeInTheDocument();
      expect(within(daily).getByText('Sign in to get on today’s board.')).toBeInTheDocument();
      expect(within(daily).getByRole('link', { name: 'Play today’s challenge' })).toHaveAttribute('href', '/word-builder?play=daily');
      expect(rpc).toHaveBeenCalledWith('daily_board', { p_day: null, p_limit: 3 });
    });

    it('shows your place once you played, and says when you haven’t', async () => {
      const played = withRpc((args) => ('p_day' in args ? { ...DAILY, me: { place: 2, score: 9, above: 12, change: null } } : BOARD), true);
      const { unmount } = renderStats(played.client);
      expect(await screen.findByText('You are #2 of 3 today')).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Play today’s challenge' })).not.toBeInTheDocument();
      unmount();
      const notYet = withRpc((args) => ('p_day' in args ? { ...DAILY, total: 0, top: [] } : BOARD), true);
      renderStats(notYet.client);
      expect(await screen.findByText('You haven’t played today’s challenge yet.')).toBeInTheDocument();
      expect(screen.getByText('Nobody has played today’s challenge yet. Be the first!')).toBeInTheDocument();
    });

    it('is left out when it can’t be read', async () => {
      const { client } = withRpc((args) => ('p_day' in args ? new Error('offline') : BOARD), true);
      renderStats(client);
      expect(await screen.findAllByText('Olena_K')).toHaveLength(13);
      expect(screen.queryByRole('region', { name: /Today’s challenge/ })).not.toBeInTheDocument();
    });
  });
});
