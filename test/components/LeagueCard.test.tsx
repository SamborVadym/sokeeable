import type { SupabaseClient } from '@supabase/supabase-js';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { LeagueCard } from '../../src/components/LeagueCard';
import { LeagueSection } from '../../src/components/profile/LeagueSection';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';
import { localWeekdayTime } from '../../src/utils/utcClock';

const weekEnd = (at: string): string => localWeekdayTime(new Date(at), 'en');

const ends = new Date(Date.now() + 3.5 * 86_400_000).toISOString();
const entry = (place: number, points: number, me = false) => ({ name: `Player_${place}`, avatar: null, points, place, me });
const LEAGUE = {
  week: '2026-12-14',
  ends_at: ends,
  points: 40,
  hidden: false,
  tier: 1,
  place: 8,
  size: 12,
  promote: 5,
  demote: 5,
  to_promotion: 31,
  to_safety: null,
  result: null,
  group: Array.from({ length: 12 }, (_, index) => entry(index + 1, 200 - index * 10, index === 7)),
  history: [
    { week: '2026-12-07', tier: 0, place: 2, points: 900, move: 'up' },
    { week: '2026-11-30', tier: 0, place: 9, points: 50, move: 'stay' },
  ],
};

const renderWith = (data: unknown, node = <LeagueCard id="t" />, rpc = jest.fn(async (_name: string, _args?: unknown) => ({ data, error: null }))) =>
  render(
    <MemoryRouter>
      <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>{node}</SupabaseContext>
    </MemoryRouter>,
  );

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u2', email: 'me@example.com' }));

describe('the league card', () => {
  it('shows the ladder, the group with its zones and medals, and the points to the promotion zone', async () => {
    signIn();
    renderWith(LEAGUE);
    const card = await screen.findByRole('region', { name: 'Silver league · #8 of 12' });
    expect(within(card).getByText('Your points this week: 40 · Days left: 4')).toBeInTheDocument();
    expect(within(card).getByText(`When the week ends (${weekEnd(ends)}) the top 5 move up a league, the bottom 5 move down.`)).toBeInTheDocument();
    const ladder = within(card).getByRole('list', { name: 'The ten leagues, from Bronze to Diamond' });
    expect(within(ladder).getAllByRole('listitem')).toHaveLength(10);
    expect(within(ladder).getByText('Silver').closest('li')).toHaveAttribute('aria-current', 'step');
    const group = within(card).getAllByRole('list')[1] as HTMLElement;
    const rows = within(group).getAllByRole('listitem');
    expect(rows).toHaveLength(14);
    expect(rows[0]).toHaveClass('border-emerald-400');
    expect(rows[0]).toHaveTextContent('🥇');
    expect(rows[3]).toHaveTextContent('4');
    expect(rows[5]).toHaveTextContent('Promotion zone');
    expect(rows[6]).toHaveClass('border-transparent');
    expect(rows[8]).toHaveTextContent('Demotion zone');
    expect(rows[9]).toHaveTextContent('You');
    expect(rows[13]).toHaveClass('border-rose-400');
    expect(within(card).getByRole('link', { name: 'Points to the promotion zone: 31. Play' })).toHaveAttribute('href', '/word-builder?play=round');
  });

  it('counts hours on the last day, and tells a player in the demotion zone what keeps them safe', async () => {
    signIn();
    const { unmount } = renderWith({ ...LEAGUE, ends_at: new Date(Date.now() + 5.5 * 3_600_000).toISOString(), place: 11, to_safety: 12 });
    expect(await screen.findByText('Your points this week: 40 · Hours left: 6')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'You’re in the demotion zone: 12 points to safety. Play' })).toBeInTheDocument();
    unmount();
    renderWith({ ...LEAGUE, tier: 0, demote: 0 });
    expect(await screen.findByText(/^When the week ends \(.+\) the top 5 move up a league\. Nobody moves down from Bronze\.$/)).toBeInTheDocument();
  });

  it('shows how last week ended once, and marks it seen', async () => {
    signIn();
    const result = { week: '2026-12-07', tier: 1, place: 2, points: 900, move: 'up', size: 30 };
    const rpc = jest.fn(async (_name: string, _args?: unknown) => ({ data: { ...LEAGUE, result }, error: null }));
    renderWith(null, <LeagueCard id="t" />, rpc);
    const dialog = await screen.findByTestId('league-result');
    expect(within(dialog).getByRole('heading', { name: 'Promoted to Gold!' })).toBeInTheDocument();
    expect(within(dialog).getByText('Last week you finished #2 of 30 in the Silver league with 900 points. A top 3 finish!')).toBeInTheDocument();
    expect(within(dialog).getByText('🥈')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(screen.queryByTestId('league-result')).not.toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('see_league_result', { p_week: '2026-12-07' });
  });

  it('says when a week ended lower or the same, without a medal', async () => {
    signIn();
    const { unmount } = renderWith({ ...LEAGUE, result: { week: '2026-12-07', tier: 2, place: 28, points: 3, move: 'down', size: 30 } });
    expect(await screen.findByRole('heading', { name: 'Moved down to Silver' })).toBeInTheDocument();
    expect(screen.queryByText(/top 3/)).not.toBeInTheDocument();
    unmount();
    renderWith({ ...LEAGUE, tier: 9, promote: 0, to_promotion: null, result: { week: '2026-12-07', tier: 9, place: 12, points: 300, move: 'stay', size: 30 } });
    expect(await screen.findByRole('heading', { name: 'You stay in Diamond' })).toBeInTheDocument();
    expect(screen.getByText(/^Diamond is the top league\. When the week ends \(.+\) the bottom 5 move down\.$/)).toBeInTheDocument();
  });

  it('says how to join, why a hidden player has no league, and when you are in the promotion zone', async () => {
    signIn();
    const { unmount } = renderWith({ ...LEAGUE, tier: null, place: null, size: null, to_promotion: null, group: [] });
    expect(await screen.findByText(/Play any game this week to join a league/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Play to score points' })).toBeInTheDocument();
    unmount();
    const hidden = renderWith({ ...LEAGUE, hidden: true, tier: null, place: null, size: null, to_promotion: null, group: [] });
    expect(await screen.findByText(/You are hidden from leaderboards/)).toBeInTheDocument();
    hidden.unmount();
    renderWith({ ...LEAGUE, place: 2, to_promotion: null });
    expect(await screen.findByRole('link', { name: 'You’re in the promotion zone: keep it' })).toBeInTheDocument();
  });

  it('is hidden when signed out or unreadable', async () => {
    signIn();
    const broken = renderWith('nope');
    await act(async () => {});
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    broken.unmount();
    act(() => useAppStore.getState().setAuth('signedOut', null));
    renderWith(LEAGUE);
    await act(async () => {});
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});

describe('the profile’s league history', () => {
  it('lists each finished week, and stays hidden with none', async () => {
    signIn();
    const { unmount } = renderWith(LEAGUE, <LeagueSection />);
    const section = await screen.findByRole('region', { name: 'Weekly leagues' });
    const weeks = within(section).getAllByRole('listitem');
    expect(within(section).getByText(/Highest league:/)).toHaveTextContent('Highest league: Silver· Top 3 finishes in these weeks: 1');
    expect(weeks[0]).toHaveTextContent(/Bronze.*🥈 #2, 900 points.*Moved up/);
    expect(weeks[1]).toHaveTextContent(/Stayed/);
    expect(weeks[1]).not.toHaveTextContent(/🥇|🥈|🥉/);
    unmount();
    renderWith({ ...LEAGUE, history: [] }, <LeagueSection />);
    await act(async () => {});
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
});
