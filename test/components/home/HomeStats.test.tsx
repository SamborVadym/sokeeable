import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../../../src/App';
import { DailyGoal } from '../../../src/components/home/DailyGoal';
import { StatsSection } from '../../../src/components/profile/StatsSection';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';
import { toRoundRow, toTestRow } from '../../../src/utils/resultRows';
import { fakeSupabase } from '../../mocks/fakeSupabase';
import { ROUND, TEST } from '../../mocks/results';

const SUMMARY = { players: 1234, rounds: 50, tests: 20, games: 310, words_found: 900, active_today: 7 };
const today = (hour: number) => {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const renderApp = (path: string, { signedIn = false, summary = SUMMARY as unknown } = {}) => {
  const fake = fakeSupabase({
    ...(signedIn ? { session: { user: { id: 'u1', email: 'olena@example.com' } } } : {}),
    tables: {
      word_builder_rounds: [{ ...toRoundRow({ ...ROUND, playedAt: today(0) }, false), user_id: 'u1' }],
      typing_tests: [
        { ...toTestRow({ ...TEST, playedAt: today(0) }, false), user_id: 'u1' },
        { ...toTestRow({ ...TEST, clientId: 't-2', playedAt: '2026-01-01T10:00:00Z', wpm: 30 }, false), user_id: 'u1' },
      ],
    },
  });
  const rpc = jest.fn(async () => ({ data: summary, error: null }));
  render(
    <MemoryRouter initialEntries={[path]}>
      <App client={{ ...fake.client, rpc } as unknown as SupabaseClient} />
    </MemoryRouter>,
  );
};

beforeEach(() => useAppStore.getState().adoptSettings({ language: 'en' }));

describe('statistics on the home page', () => {
  it('shows the platform’s numbers to everyone, with a link to Statistics', async () => {
    renderApp('/');
    const block = await screen.findByRole('region', { name: 'Sokeeable in numbers' });
    expect(within(block).getByText('Players')).toBeInTheDocument();
    expect(within(block).getByText('1,234')).toBeInTheDocument();
    expect(within(block).getByText('Games played')).toBeInTheDocument();
    expect(within(block).getByText('310')).toBeInTheDocument();
    expect(within(block).queryByText(/Days in a row/)).not.toBeInTheDocument();
    await userEvent.click(within(block).getByRole('link', { name: 'All statistics and leaderboards →' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Statistics' })).toBeInTheDocument();
    expect(await screen.findByText('Played in the last 24 hours')).toBeInTheDocument();
  });

  it('shows a signed-in player’s streak and daily goal', async () => {
    renderApp('/', { signedIn: true });
    expect(await screen.findByText('Days in a row: 1')).toBeInTheDocument();
    expect(screen.getByText('Games played today: 2 of 10')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Today’s goal' })).toHaveAttribute('value', '2');
  });

  it('shows nothing when there are no numbers', async () => {
    renderApp('/', { summary: null });
    expect(await screen.findByRole('heading', { name: 'Games' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Sokeeable in numbers' })).not.toBeInTheDocument();
  });
});

describe('statistics on the profile', () => {
  it('shows totals, records, the speed chart and the last 12 weeks', async () => {
    renderApp('/profile', { signedIn: true });
    const section = await screen.findByRole('region', { name: 'Your statistics' });
    expect(within(section).getByText('Word Builder, 3 min: 2 words')).toBeInTheDocument();
    expect(within(section).getByText('Typing test, 60 s: 52.5 wpm')).toBeInTheDocument();
    expect(within(section).getByText('Typing speed went from 30 to 52.5 wpm')).toBeInTheDocument();
    expect(within(section).getByText('Latest')).toBeInTheDocument();
    expect(within(section).getByText('Days played in the last 12 weeks: 1 · Results: 2')).toBeInTheDocument();
  });
});

describe('the daily goal and empty records', () => {
  it('says when the goal is done, and asks to keep a streak alive', () => {
    const { rerender } = render(<DailyGoal progress={{ streak: 4, today: 5, goal: 3, playedToday: true }} />);
    expect(screen.getByText('Today’s goal is done. Well played!')).toBeInTheDocument();
    rerender(<DailyGoal progress={{ streak: 4, today: 0, goal: 3, playedToday: false }} />);
    expect(screen.getByText('Play today to keep your streak.')).toBeInTheDocument();
  });

  it('invites a first game when there are no records', () => {
    useAppStore.getState().setRounds([]);
    useAppStore.getState().setTests([]);
    render(<StatsSection />);
    expect(screen.getByText('Play a game to set your first record.')).toBeInTheDocument();
    expect(screen.queryByText('Latest')).not.toBeInTheDocument();
    expect(screen.getByText('Finish two typing tests to see how your speed changes.')).toBeInTheDocument();
  });
});

describe('every game in the profile’s statistics', () => {
  it('counts each game played and shows the Memory Match and Word Dice records', async () => {
    const totals = {
      rounds: 1,
      tests: 2,
      words_found: 12,
      best_words: [],
      best_wpm: [],
      games: { 'word-builder': 1, 'typing-speed-test': 2, 'memory-match': 3, 'picture-match': 4, 'word-dice': 5 },
      memory_fastest_ms: 41_250,
      dice_best: 37,
    };
    const rpc = jest.fn(async (name: string) => ({ data: name === 'my_totals' ? totals : [], error: null }));
    useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'olena@example.com' });
    useAppStore.getState().setRounds([]);
    useAppStore.getState().setTests([]);
    render(
      <SupabaseContext value={{ rpc } as unknown as SupabaseClient}>
        <StatsSection />
      </SupabaseContext>,
    );
    const byGame = await screen.findByRole('heading', { name: 'Games played, by game' });
    expect(screen.getByText('Memory Match: fastest board, 41.2 s')).toBeInTheDocument();
    expect(screen.getByText('Word Dice: best round, 37 points')).toBeInTheDocument();
    expect(byGame).toBeInTheDocument();
    expect(screen.getByText('Picture Match')).toBeInTheDocument();
    // 15 games in all, of 5 different ones.
    expect(screen.getByText('15')).toBeInTheDocument();
    expect(screen.getByText('Different games')).toBeInTheDocument();
    useAppStore.getState().setAuth('signedOut', null);
  });
});
