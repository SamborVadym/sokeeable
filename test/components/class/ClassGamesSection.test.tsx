import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { ClassGamesSection } from '../../../src/components/class/ClassGamesSection';
import { LanguageContext } from '../../../src/hooks/useI18n';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';

const show = async (list: unknown, role: 'teacher' | 'student' | null, signedIn = true) => {
  useAppStore.setState({
    auth: { status: signedIn ? 'signedIn' : 'signedOut', account: signedIn ? { id: 'u1', email: 'a@b.c' } : null },
    profile: { ...useAppStore.getState().profile, role },
  } as never);
  const rpc = jest.fn(async () => (list === null ? { data: null, error: { message: 'no' } } : { data: list, error: null }));
  render(
    <LanguageContext value="en">
      <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>
        <MemoryRouter>
          <ClassGamesSection />
        </MemoryRouter>
      </SupabaseContext>
    </LanguageContext>,
  );
  await act(async () => {});
  return rpc;
};

describe('Class games on the Duels page', () => {
  it('lists a teacher’s class games with the winner, and a student’s place, each opening its table', async () => {
    const rpc = await show(
      [
        { id: ID, game: 'word-dice', role: 'teacher', status: 'done', created_at: '2026-12-26T10:00:00Z', count: 4, winner: 'Iryna', place: null },
        { id: 'b', game: 'word-dice', role: 'player', status: 'done', created_at: '2026-12-20T10:00:00Z', count: 9, winner: 'Olena', place: 2 },
        { id: 'c', game: 'word-dice', role: 'teacher', status: 'playing', created_at: '2026-12-19T10:00:00Z', count: 2, winner: null, place: null },
      ],
      'teacher',
    );
    expect(rpc).toHaveBeenCalledWith('my_class_games', { p_limit: 20 });
    const items = within(screen.getByTestId('class-games')).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Your class · students: 4 · Winner: Iryna');
    expect(items[1]).toHaveTextContent('Class game · Your place: 2 · Winner: Olena');
    expect(items[2]).toHaveTextContent('Playing now');
    expect(within(items[0] as HTMLElement).getByRole('link')).toHaveAttribute('href', `/word-dice?class=${ID}`);
  });

  it('tells a teacher with no class games how to start one', async () => {
    await show([], 'teacher');
    expect(screen.getByText(/press “Play with class”/)).toBeInTheDocument();
  });

  it('stays hidden for a student who never played in one, and for visitors', async () => {
    await show([], 'student');
    expect(screen.queryByTestId('class-games')).not.toBeInTheDocument();
  });

  it('stays hidden signed out', async () => {
    const rpc = await show([], null, false);
    expect(rpc).not.toHaveBeenCalled();
    expect(screen.queryByTestId('class-games')).not.toBeInTheDocument();
  });

  it('tells a teacher when the list can’t be read', async () => {
    await show(null, 'teacher');
    expect(screen.getByRole('alert')).toHaveTextContent('couldn’t be loaded');
  });
});
