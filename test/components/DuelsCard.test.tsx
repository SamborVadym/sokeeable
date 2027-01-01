import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { DuelsCard } from '../../src/components/DuelsCard';
import { DuelsSection } from '../../src/components/profile/DuelsSection';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';

const at = '2026-12-16T10:00:00Z';
const RECORD = {
  won: 3,
  lost: 1,
  drawn: 1,
  your_move: 2,
  total: 5,
  items: [
    { id: 'd1', at, opponent: { name: 'Ann_A', avatar: 'u1/a.webp' }, status: 'done', outcome: 'won', my_turn: 'done', mine: 4, theirs: 2 },
    { id: 'd2', at, opponent: { name: null, avatar: null }, status: 'done', outcome: 'draw', my_turn: 'done', mine: 1, theirs: 1 },
  ],
};

const renderWith = (data: unknown, node = <DuelsCard />) => {
  const rpc = jest.fn(async () => ({ data, error: null }));
  const client = { rpc, storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }) }) } } as unknown as SupabaseClient;
  return {
    rpc,
    ...render(
      <MemoryRouter>
        <SupabaseContext value={client}>{node}</SupabaseContext>
      </MemoryRouter>,
    ),
  };
};

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u2', email: 'me@example.com' }));

describe('the "Your duels" card', () => {
  it('shows the totals, the duels waiting for your move, the latest results, and the buttons', async () => {
    signIn();
    const { rpc } = renderWith(RECORD);
    const card = await screen.findByRole('region', { name: 'Your duels' });
    expect(rpc).toHaveBeenCalledWith('my_duels', { p_filter: 'finished', p_limit: 5, p_offset: 0 });
    expect(within(card).getByText('Won').nextSibling).toHaveTextContent('3');
    expect(within(card).getByRole('link', { name: 'Duels waiting for your move: 2' })).toHaveAttribute('href', '/duels?filter=waiting');
    expect(within(card).getByRole('link', { name: /vs Ann_A.*Won 4:2/ })).toHaveAttribute('href', '/word-builder/duel/d1');
    expect(within(card).getByRole('link', { name: /vs a player.*Draw 1:1/ })).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Start a new duel' })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'All duels' })).toHaveAttribute('href', '/duels');
  });

  it('asks which game a new duel is in, and links to that game’s duel start', async () => {
    signIn();
    renderWith(RECORD);
    const card = await screen.findByRole('region', { name: 'Your duels' });
    fireEvent.click(within(card).getByRole('button', { name: 'Start a new duel' }));
    const dialog = screen.getByRole('dialog', { name: 'Choose a game' });
    expect(dialog).toHaveAccessibleDescription('Which game do you want to play the duel in?');
    const links = within(dialog).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['🧩Word Builder', '/word-builder?play=duel'],
      ['🃏Memory Match', '/memory-match?play=duel'],
      ['🎲Word Dice', '/word-dice?play=duel'],
      ['👆Swipe Cards', '/swipe-cards?play=duel'],
    ]);
    expect(links[0]).toHaveFocus();
    fireEvent.click(links[2] as HTMLElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole('button', { name: 'Start a new duel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('names an opponent who deleted their account “Deleted player”', async () => {
    signIn();
    const gone = { id: 'd9', at, opponent: { name: null, avatar: null, deleted: true }, status: 'done', outcome: 'lost', my_turn: 'done', mine: 1, theirs: 3 };
    renderWith({ ...RECORD, items: [gone] });
    const card = await screen.findByRole('region', { name: 'Your duels' });
    expect(within(card).getByRole('link', { name: /vs Deleted player.*Lost 1:3/ })).toBeInTheDocument();
  });

  it('lists duels others invited you to, and the player you invited', async () => {
    signIn();
    const items = [
      { id: 'd7', at, opponent: { name: 'Olena_K', avatar: null }, status: 'invited', outcome: null, my_turn: 'ready', mine: null, theirs: null },
      { id: 'd8', at, opponent: null, invited: { name: 'Bo_B', avatar: null }, status: 'open', outcome: null, my_turn: 'done', mine: null, theirs: null },
      { id: 'd9', at, opponent: null, invited: { name: null, avatar: null }, status: 'open', outcome: null, my_turn: 'ready', mine: null, theirs: null },
    ];
    renderWith({ ...RECORD, items });
    const card = await screen.findByRole('region', { name: 'Your duels' });
    expect(within(card).getByRole('link', { name: /vs Olena_K.*Olena_K invited you/ })).toHaveAttribute('href', '/word-builder/duel/d7');
    expect(within(card).getByRole('link', { name: /Invited Bo_B.*Waiting for Bo_B to accept/ })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /Invited a player.*Play your turn/ })).toBeInTheDocument();
  });

  it('offers a first duel with none yet, and is hidden signed out or when unreadable', async () => {
    signIn();
    const empty = renderWith({ ...RECORD, won: 0, lost: 0, drawn: 0, your_move: 0, total: 0, items: [] });
    const card = await screen.findByRole('region', { name: 'Your duels' });
    expect(within(card).queryByRole('list')).not.toBeInTheDocument();
    expect(within(card).queryByText(/waiting for your move/)).not.toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Start a new duel' })).toBeInTheDocument();
    empty.unmount();
    const broken = renderWith('nope');
    await act(async () => {});
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    broken.unmount();
    act(() => useAppStore.getState().setAuth('signedOut', null));
    renderWith(RECORD);
    await act(async () => {});
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('the profile’s duels', () => {
  it('shows won, lost and drawn, and links to all duels', async () => {
    signIn();
    renderWith(RECORD, <DuelsSection />);
    const section = await screen.findByRole('region', { name: 'Duels' });
    expect(within(section).getByText('Lost').nextSibling).toHaveTextContent('1');
    expect(within(section).getByRole('link', { name: 'All duels' })).toHaveAttribute('href', '/duels');
    expect(within(section).queryByRole('list')).not.toBeInTheDocument();
  });
});
