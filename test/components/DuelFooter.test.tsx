import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { DuelFooter } from '../../src/components/DuelFooter';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import type { RematchDuel } from '../../src/types/rematch';

const OLENA = { name: 'Olena', deleted: false };
const PETRO = { name: 'Petro', deleted: false };
const over = (me: 'creator' | 'opponent' | null): NonNullable<RematchDuel> => ({ id: 'd-1', status: 'done', me, creator: OLENA, opponent: PETRO });

type Reply = { data: unknown; error: { message: string; details?: string } | null };

const clientWith = (replies: Record<string, () => Reply>) => {
  const rpc = jest.fn(async (name: string) => (replies[name] ?? (() => ({ data: null, error: null })))());
  return { client: { rpc } as unknown as SupabaseClient, rpc };
};

const Where = () => <p data-testid="where">{useLocation().pathname + useLocation().search}</p>;

const show = (duel: RematchDuel, client: SupabaseClient | null, game: 'word-dice' | 'word-builder' = 'word-dice') =>
  render(
    <SupabaseContext.Provider value={client}>
      <MemoryRouter initialEntries={['/start']}>
        <Routes>
          <Route path="*" element={<><DuelFooter game={game} duel={duel} playRoundText="Play a round" /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </SupabaseContext.Provider>,
  );

describe('DuelFooter', () => {
  it('gives a visitor, or a missing duel, a round and Home', () => {
    show(null, null);
    expect(screen.getByRole('link', { name: 'Play a round' })).toHaveAttribute('href', '/word-dice?play=round');
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('gives a visitor of a finished duel the round as the main button', () => {
    show(over(null), null);
    expect(screen.getByRole('link', { name: 'Play a round' }).className).toContain('btn-primary');
  });

  it('gives the players of a duel still on only Home', () => {
    const { client, rpc } = clientWith({});
    show({ ...over('creator'), status: 'ready' }, client);
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('lets the creator start a rematch, which opens the new duel', async () => {
    const user = userEvent.setup();
    const { client, rpc } = clientWith({ rematch_duel: () => ({ data: 'd-2', error: null }) });
    show(over('creator'), client);
    expect(screen.getByText(/same player on a new board/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Rematch' }));
    expect(rpc).toHaveBeenCalledWith('rematch_duel', { p_game: 'word-dice', p_duel: 'd-1' });
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/word-dice?duel=d-2'));
  });

  it('opens a Word Builder rematch at its own address', async () => {
    const user = userEvent.setup();
    const { client } = clientWith({ rematch_duel: () => ({ data: 'd-2', error: null }) });
    show(over('creator'), client, 'word-builder');
    await user.click(screen.getByRole('button', { name: 'Rematch' }));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/word-builder/duel/d-2'));
  });

  it('gives the creator the rematch they already started', async () => {
    const { client } = clientWith({ duel_rematch: () => ({ data: 'd-2', error: null }) });
    show(over('creator'), client);
    expect(await screen.findByRole('link', { name: 'Open the rematch' })).toHaveAttribute('href', '/word-dice?duel=d-2');
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
  });

  it('says whose duels for today are used up, and when the rematch failed', async () => {
    const user = userEvent.setup();
    let reply: Reply = { data: null, error: { message: 'daily duel limit', details: '10' } };
    const { client } = clientWith({ rematch_duel: () => reply });
    show(over('creator'), client);
    await user.click(screen.getByRole('button', { name: 'Rematch' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That’s all your duels for today');
    reply = { data: null, error: { message: 'opponent duel limit', details: '10' } };
    await user.click(screen.getByRole('button', { name: 'Rematch' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your opponent has played all their duels for today');
    reply = { data: null, error: { message: 'duel not over yet' } };
    await user.click(screen.getByRole('button', { name: 'Rematch' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The rematch couldn’t be started');
  });

  it('says so while the rematch is being made', async () => {
    const user = userEvent.setup();
    let answer: (reply: Reply) => void = () => undefined;
    const rpc = jest.fn((name: string) =>
      name === 'rematch_duel' ? new Promise<Reply>((resolve) => (answer = resolve)) : Promise.resolve({ data: null, error: null }),
    );
    show(over('creator'), { rpc } as unknown as SupabaseClient);
    await user.click(screen.getByRole('button', { name: 'Rematch' }));
    expect(screen.getByRole('button', { name: 'Starting the rematch…' })).toBeDisabled();
    answer({ data: null, error: null });
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('shows the invited player the rematch the creator started', async () => {
    const { client } = clientWith({ duel_rematch: () => ({ data: 'd-2', error: null }) });
    show(over('opponent'), client);
    expect(await screen.findByText('Olena started a rematch.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Play the rematch' })).toHaveAttribute('href', '/word-dice?duel=d-2');
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Play a round' })).not.toBeInTheDocument();
  });

  it('names nobody when the creator has no name to show', async () => {
    const { client } = clientWith({ duel_rematch: () => ({ data: 'd-2', error: null }) });
    show({ ...over('opponent'), creator: { name: 'Olena', deleted: true } }, client);
    expect(await screen.findByText('Your opponent started a rematch.')).toBeInTheDocument();
  });

  it('offers no rematch with a player who deleted their account, or nobody joined', () => {
    const { client, rpc } = clientWith({});
    const { unmount } = show({ ...over('creator'), opponent: { name: null, deleted: true } }, client);
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
    unmount();
    show({ ...over('creator'), status: 'expired', opponent: null }, client);
    expect(screen.queryByRole('button', { name: 'Rematch' })).not.toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('gives the invited player only Home while there is no rematch, also when it can’t be read', async () => {
    const rpc = jest.fn(() => Promise.reject(new Error('offline')));
    show(over('opponent'), { rpc } as unknown as SupabaseClient);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('duel_rematch', { p_game: 'word-dice', p_duel: 'd-1' }));
    expect(screen.queryByRole('link', { name: 'Play the rematch' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument();
  });
});
