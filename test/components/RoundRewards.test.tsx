import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MascotCheer } from '../../src/components/MascotCheer';
import { RoundRewards } from '../../src/components/RoundRewards';
import { REWARD_CHECKS_MS } from '../../src/hooks/useRoundRewards';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';
import { dayKey } from '../../src/utils/activity';
import { progressClient, type ProgressState } from '../mocks/progressRpc';

const renderWith = (client: SupabaseClient | null, ui = <RoundRewards />) =>
  render(
    <MemoryRouter>
      <SupabaseContext value={client}>{ui}</SupabaseContext>
    </MemoryRouter>,
  );
const today = dayKey(new Date());

describe('RoundRewards', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useAppStore.setState(({ settings }) => ({ settings: { ...settings, language: 'en', dailyGoal: 5 } }));
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));
  });
  afterEach(() => jest.useRealTimers());

  const show = async (state: ProgressState, ui?: React.JSX.Element) => {
    act(() => useAppStore.getState().setRoundStart({ userId: 'u1', week: '2026-12-21', points: 30, streak: 1, today: 4, levels: { streak: 1 } }));
    const view = renderWith(progressClient(state).client, ui);
    await act(async () => {
      jest.advanceTimersByTime(REWARD_CHECKS_MS[1]);
    });
    return view;
  };

  it('shows the points, the streak, the goal and a new badge in a live region', async () => {
    const yesterday = dayKey(new Date(Date.now() - 86_400_000));
    await show({
      points: 42,
      days: [{ day: yesterday, count: 1 }, { day: today, count: 5 }],
      counts: { streak: 7 },
    });
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('What this round earned');
    // Shown at once here (no motion in tests); screen readers get it once in the hidden copy.
    expect(region).toHaveTextContent('League points: +12');
    expect(region).toHaveTextContent('Days in a row: 2');
    expect(region).toHaveTextContent('Today’s goal reached!');
    // A later level is a level up, and it links to the badge on the profile.
    const link = screen.getByRole('link', { name: /Badge level up! On fire, level 2/ });
    expect(link).toHaveAttribute('href', '/profile#badge-streak');
    expect(link).toHaveTextContent('(see it on your profile)');
  });

  it('calls a first level a new badge', async () => {
    act(() => useAppStore.getState().setRoundStart({ userId: 'u1', week: '2026-12-21', points: 30, streak: 1, today: 4, levels: {} }));
    renderWith(progressClient({ points: 30, days: [], counts: { streak: 3 } }).client);
    await act(async () => {
      jest.advanceTimersByTime(REWARD_CHECKS_MS[1]);
    });
    expect(screen.getByRole('link', { name: /New badge! On fire/ })).toHaveAttribute('href', '/profile#badge-streak');
  });

  it('leaves the region empty when the round earned nothing', async () => {
    await show({ points: 30, days: [] });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('is empty signed out, and sits under Kee on every end screen', async () => {
    act(() => useAppStore.getState().setAuth('signedOut', null));
    await show({ points: 99, days: [] }, <MascotCheer mood="happy" seed={0} />);
    expect(screen.getByTestId('mascot-cheer')).toBeInTheDocument();
    expect(screen.getByTestId('round-rewards')).toBeEmptyDOMElement();
  });
});

describe('RoundRewards lined up', () => {
  it('centres under Kee, or starts on the left where the end screen does', () => {
    const { unmount } = render(<MemoryRouter><MascotCheer mood="happy" seed={0} align="start" /></MemoryRouter>);
    expect(screen.getByTestId('round-rewards')).toHaveClass('justify-start');
    unmount();
    render(<MemoryRouter><MascotCheer mood="happy" seed={0} /></MemoryRouter>);
    expect(screen.getByTestId('round-rewards')).toHaveClass('justify-center');
  });
});
