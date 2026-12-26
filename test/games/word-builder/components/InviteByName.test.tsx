import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { WordBuilder } from '../../../../src/games/word-builder/WordBuilder';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';
import { useAppStore } from '../../../../src/store/appStore';

const ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const OPEN = {
  id: ID,
  status: 'open',
  me: 'creator',
  deadline: '2026-12-25T10:00:00Z',
  creator: { name: 'Ann_A', avatar: null },
  opponent: null,
  mine: { turn: 'done', score: 2 },
  theirs: { turn: 'none' },
};

type Reply = (args: Record<string, unknown>) => unknown;

const clientWith = (replies: Record<string, Reply>) => {
  const rpc = jest.fn(async (name: string, args: Record<string, unknown> = {}) => {
    const reply = replies[name];
    if (!reply) return { data: null, error: { message: 'none' } };
    const data = reply(args);
    return data instanceof Error ? { data: null, error: { message: data.message } } : { data, error: null };
  });
  const storage = { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }) }) };
  return { rpc, client: { rpc, storage } as unknown as SupabaseClient };
};

const open = (client: SupabaseClient) =>
  render(
    <MemoryRouter initialEntries={[`/word-builder/duel/${ID}`]}>
      <SupabaseContext value={client}>
        <Routes>
          <Route path="/word-builder/*" element={<WordBuilder />} />
        </Routes>
      </SupabaseContext>
    </MemoryRouter>,
  );

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));

describe('inviting a player to a duel by nickname', () => {
  it('searches as the creator types, invites one player, and then shows only the result and who is awaited', async () => {
    signIn();
    const user = userEvent.setup();
    let invited: unknown = null;
    const { client, rpc } = clientWith({
      join_duel: () => ({ ...OPEN, invited }),
      find_players: () => ({ limited: false, players: [{ name: 'Olena_K', avatar: 'u2/a.webp' }] }),
      invite_to_duel: () => {
        invited = { name: 'Olena_K', avatar: null };
        return { ok: true, invited };
      },
    });
    open(client);
    expect(await screen.findByTestId('duel-invite-more')).not.toHaveAttribute('open');
    await user.click(screen.getByText('Invite a player or share the link'));
    const box = await screen.findByLabelText('Nickname (3 letters or more)');
    await user.type(box, 'ol');
    expect(rpc).not.toHaveBeenCalledWith('find_players', expect.anything());
    await user.type(box, 'e');
    await user.click(await screen.findByRole('button', { name: 'Invite' }));
    expect(rpc).toHaveBeenCalledWith('find_players', { p_query: 'ole' });
    expect(rpc).toHaveBeenCalledWith('invite_to_duel', { p_duel: ID, p_nickname: 'Olena_K' });
    expect(await screen.findByTestId('duel-waiting')).toHaveTextContent('Waiting for Olena_K to accept your invitation.');
    expect(screen.queryByTestId('duel-invite-more')).not.toBeInTheDocument();
    expect(screen.queryByTestId('duel-invite')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('says when nobody matches, the searches are limited or the search fails', async () => {
    signIn();
    const user = userEvent.setup();
    let answer: unknown = { limited: false, players: [] };
    const { client } = clientWith({ join_duel: () => OPEN, find_players: () => (answer instanceof Error ? answer : answer) });
    open(client);
    const box = await screen.findByLabelText('Nickname (3 letters or more)');
    await user.type(box, 'zzz');
    expect(await screen.findByText(/No player found/)).toBeInTheDocument();
    answer = { limited: true, players: [] };
    await user.type(box, 'a');
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many searches');
    answer = new Error('down');
    await user.type(box, 'b');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not search'));
  });

  it('explains why an invitation was refused, or failed', async () => {
    signIn();
    const user = userEvent.setup();
    let reply: unknown = { ok: false, reason: 'busy' };
    const { client } = clientWith({
      join_duel: () => OPEN,
      find_players: () => ({ limited: false, players: [{ name: 'Olena_K', avatar: null }] }),
      invite_to_duel: () => reply,
    });
    open(client);
    await user.type(await screen.findByLabelText('Nickname (3 letters or more)'), 'ole');
    await user.click(await screen.findByRole('button', { name: 'Invite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('many invitations waiting');
    reply = new Error('offline');
    await user.click(screen.getByRole('button', { name: 'Invite' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Could not send the invitation'));
  });

  it('before the creator plays, keeps the tools open and says who was invited', async () => {
    signIn();
    const { client } = clientWith({ join_duel: () => ({ ...OPEN, mine: { turn: 'ready' }, invited: { name: 'Olena_K', avatar: null } }) });
    open(client);
    expect(await screen.findByTestId('duel-invited')).toHaveTextContent('Invited Olena_K.');
    expect(screen.getByTestId('duel-invite')).toBeInTheDocument();
    expect(screen.queryByTestId('duel-invite-more')).not.toBeInTheDocument();
  });

  it('tells another player that the duel waits for someone else', async () => {
    signIn();
    const { client } = clientWith({ join_duel: () => ({ ...OPEN, me: null, mine: null, theirs: null, reserved: true }) });
    open(client);
    expect(await screen.findByText('This duel is waiting for another player.')).toBeInTheDocument();
    expect(screen.queryByTestId('duel-invite-by-name')).not.toBeInTheDocument();
  });
});
