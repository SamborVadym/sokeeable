import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { DuelsPage } from '../../src/pages/DuelsPage';
import { useAppStore } from '../../src/store/appStore';

type Args = { p_filter: string; p_limit: number; p_offset: number; p_game?: string };

const Address = () => <output data-testid="address">{useLocation().search}</output>;

const item = (n: number) => ({
  id: `d${n}`,
  at: '2026-12-16T10:00:00Z',
  opponent: { name: `Player_${n}`, avatar: null },
  status: 'ready',
  outcome: null,
  my_turn: 'ready',
  mine: null,
  theirs: null,
});

const renderAt = (reply: (args: Args) => unknown, address = '/duels', client: SupabaseClient | null = null) => {
  const rpc = jest.fn(async (_name: string, args: Args) => {
    const data = reply(args);
    return data instanceof Error ? { data: null, error: { message: data.message } } : { data, error: null };
  });
  render(
    <MemoryRouter initialEntries={[address]}>
      <SupabaseContext value={client ?? ({ rpc } as unknown as SupabaseClient)}>
        <DuelsPage />
        <Address />
      </SupabaseContext>
    </MemoryRouter>,
  );
  return rpc;
};

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u2', email: 'me@example.com' }));

describe('the "All duels" page', () => {
  it('lists the duels a page at a time, and filters them', async () => {
    signIn();
    const rpc = renderAt(({ p_offset }) => ({
      won: 0,
      lost: 0,
      drawn: 0,
      your_move: 25,
      total: 25,
      items: Array.from({ length: p_offset === 0 ? 20 : 5 }, (_, index) => item(p_offset + index + 1)),
    }));
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(20);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByText('Your turn: Player_1 is waiting')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(rpc).toHaveBeenLastCalledWith('my_duels', { p_filter: 'all', p_limit: 20, p_offset: 20 });
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Finished' }));
    expect(screen.getByRole('button', { name: 'Finished' })).toHaveAttribute('aria-pressed', 'true');
    expect(rpc).toHaveBeenLastCalledWith('my_duels', { p_filter: 'finished', p_limit: 20, p_offset: 0 });
  });

  it('lists memory duels with their game and times, and links them to their page', async () => {
    signIn();
    renderAt(() => ({
      won: 1,
      lost: 1,
      drawn: 0,
      your_move: 0,
      total: 2,
      items: [
        { ...item(1), game: 'memory-match', status: 'done', outcome: 'won', my_turn: 'done', mine: 30560, theirs: 41200 },
        { ...item(2), status: 'done', outcome: 'lost', my_turn: 'done', mine: 4, theirs: 9 },
      ],
    }));
    expect(await screen.findByText('Won 30.5 s vs 41.2 s')).toBeInTheDocument();
    expect(screen.getByText('Lost 4:9')).toBeInTheDocument();
    const list = within(screen.getByRole('list'));
    expect(list.getByText('Memory Match')).toBeInTheDocument();
    expect(list.getByText('Word Builder')).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links[0]).toHaveAttribute('href', '/memory-match?duel=d1');
    expect(links[1]).toHaveAttribute('href', '/word-builder/duel/d2');
  });

  it('opens on the filter in the address, says when there are none, and when they can’t be loaded', async () => {
    signIn();
    const rpc = renderAt(({ p_filter }) => (p_filter === 'waiting' ? { won: 0, lost: 0, drawn: 0, your_move: 0, total: 0, items: [] } : new Error('offline')), '/duels?filter=waiting');
    expect(await screen.findByText('No duels here.')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('my_duels', { p_filter: 'waiting', p_limit: 20, p_offset: 0 });
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your duels couldn’t be loaded.');
  });

  it('filters by game, keeps both filters in the address, and goes back to the first page', async () => {
    signIn();
    const rpc = renderAt(({ p_offset, p_game }) => ({
      won: 0,
      lost: 0,
      drawn: 0,
      your_move: 0,
      total: p_game ? 1 : 25,
      items: p_game ? [{ ...item(1), game: p_game }] : Array.from({ length: p_offset === 0 ? 20 : 5 }, (_, index) => item(p_offset + index + 1)),
    }));
    expect(await screen.findByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All games' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Word Dice' }));
    expect(screen.getByRole('button', { name: 'Word Dice' })).toHaveAttribute('aria-pressed', 'true');
    expect(rpc).toHaveBeenLastCalledWith('my_duels', { p_filter: 'all', p_limit: 20, p_offset: 0, p_game: 'word-dice' });
    expect(await screen.findAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByTestId('address')).toHaveTextContent('?game=word-dice');
    fireEvent.click(screen.getByRole('button', { name: 'Finished' }));
    expect(rpc).toHaveBeenLastCalledWith('my_duels', { p_filter: 'finished', p_limit: 20, p_offset: 0, p_game: 'word-dice' });
    expect(screen.getByTestId('address')).toHaveTextContent('?filter=finished&game=word-dice');
    fireEvent.click(screen.getByRole('button', { name: 'All games' }));
    expect(rpc).toHaveBeenLastCalledWith('my_duels', { p_filter: 'finished', p_limit: 20, p_offset: 0 });
    expect(screen.getByTestId('address')).toHaveTextContent('?filter=finished');
  });

  it('opens on the game in the address, and ignores an unknown one', async () => {
    signIn();
    const empty = { won: 0, lost: 0, drawn: 0, your_move: 0, total: 0, items: [] };
    const rpc = renderAt(() => empty, '/duels?game=swipe-cards');
    expect(await screen.findByText('No duels here.')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('my_duels', { p_filter: 'all', p_limit: 20, p_offset: 0, p_game: 'swipe-cards' });
    expect(screen.getByRole('button', { name: 'Swipe Cards' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows every game for an unknown game in the address', async () => {
    signIn();
    const rpc = renderAt(() => ({ won: 0, lost: 0, drawn: 0, your_move: 0, total: 0, items: [] }), '/duels?game=chess');
    expect(await screen.findByText('No duels here.')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('my_duels', { p_filter: 'all', p_limit: 20, p_offset: 0 });
    expect(screen.getByRole('button', { name: 'All games' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says it is loading, not "sign in", while the saved sign-in is still being read', () => {
    act(() => useAppStore.getState().setAuth('loading', null));
    renderAt(() => null);
    expect(screen.getByText('Loading your duels…')).toBeInTheDocument();
    expect(screen.queryByText('Sign in to see your duels.')).not.toBeInTheDocument();
  });

  it('asks a visitor to sign in', () => {
    act(() => useAppStore.getState().setAuth('signedOut', null));
    renderAt(() => null);
    expect(screen.getByText('Sign in to see your duels.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'All' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'All games' })).not.toBeInTheDocument();
  });

  describe('deleting waiting duels', () => {
    type Listed = Omit<ReturnType<typeof item>, 'opponent' | 'outcome' | 'mine' | 'theirs'> & {
      game?: string;
      opponent: { name: string; avatar: null } | null;
      outcome: string | null;
      mine: number | null;
      theirs: number | null;
    };
    const record = (items: Listed[]) => ({ won: 0, lost: 0, drawn: 0, your_move: items.length, total: items.length, items });
    const waiting: Listed[] = [
      { ...item(1), status: 'open', opponent: null, my_turn: 'done' },
      { ...item(2), game: 'word-dice', status: 'invited' },
      { ...item(3), game: 'swipe-cards' },
      { ...item(4), status: 'done', outcome: 'won', my_turn: 'done', mine: 3, theirs: 1 },
      { ...item(5), game: 'memory-match', status: 'expired' },
    ];

    it('deletes one waiting duel after asking, and offers nothing on decided or expired ones', async () => {
      signIn();
      let items = waiting;
      let fail = true;
      const rpc = renderAt((args) => {
        if ('p_duel' in args) {
          if (fail) return new Error('gone');
          items = items.filter((duel) => duel.id !== (args as unknown as { p_duel: string }).p_duel);
          return null;
        }
        return record(items);
      });
      expect(await screen.findByRole('button', { name: 'Delete: vs Player_2, Word Dice' })).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /^Delete: / })).toHaveLength(3);
      expect(screen.queryByRole('button', { name: 'Delete all waiting' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Delete: vs Player_2, Word Dice' }));
      expect(screen.getByRole('dialog', { name: 'Delete this duel?' })).toHaveTextContent('You decline the invitation');
      fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Delete: vs Player_3, Swipe Cards' }));
      expect(screen.getByRole('dialog')).toHaveTextContent('The duel leaves your list');
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('The duel couldn’t be deleted.');
      fail = false;
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
      expect(await screen.findByText('The duel was deleted.')).toBeInTheDocument();
      await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(4));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(rpc).toHaveBeenCalledWith('delete_duel', { p_game: 'swipe-cards', p_duel: 'd3' });
      fireEvent.click(screen.getByRole('button', { name: /^Delete: Your duel/ }));
      expect(screen.getByRole('dialog')).toHaveTextContent('Nobody has joined it yet');
    });

    it('deletes all waiting duels of the chosen game, after asking', async () => {
      signIn();
      let items = waiting.slice(0, 3);
      let fail = true;
      const rpc = renderAt((args) => {
        if (!('p_filter' in args)) {
          if (fail) return new Error('offline');
          const count = items.length;
          items = [];
          return count;
        }
        return record(items);
      }, '/duels?filter=waiting&game=word-dice');
      fireEvent.click(await screen.findByRole('button', { name: 'Delete all waiting' }));
      expect(screen.getByRole('dialog', { name: 'Delete all waiting duels?' })).toHaveTextContent('Only the duels of Word Dice.');
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('The duels couldn’t be deleted.');
      fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete all waiting' }));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      fail = false;
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
      expect(await screen.findByText('Duels deleted: 3.')).toBeInTheDocument();
      expect(rpc).toHaveBeenCalledWith('delete_waiting_duels', { p_game: 'word-dice' });
      expect(await screen.findByText('No duels here.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Delete all waiting' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'All games' }));
      expect(screen.queryByText('Duels deleted: 3.')).not.toBeInTheDocument();
    });

    it('deletes the waiting duels of every game when no game is chosen', async () => {
      signIn();
      const rpc = renderAt((args) => ('p_filter' in args ? record(waiting.slice(0, 2)) : 2), '/duels?filter=waiting');
      fireEvent.click(await screen.findByRole('button', { name: 'Delete all waiting' }));
      expect(screen.getByRole('dialog')).not.toHaveTextContent('Only the duels of');
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
      expect(await screen.findByText('Duels deleted: 2.')).toBeInTheDocument();
      expect(rpc).toHaveBeenCalledWith('delete_waiting_duels', {});
    });
  });
});
