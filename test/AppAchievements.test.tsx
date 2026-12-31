import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../src/App';
import { useAppStore } from '../src/store/appStore';
import { fakeSupabase } from './mocks/fakeSupabase';

const user = { id: 'u1', email: 'olena.k@example.com' };
const COUNTS = {
  results: 120, games: 4, streak: 8, early: 0, night: 0, photo: 0, duel_wins: 0, words: 1200, long_word: 7, daily: 3,
  typing_tests: 0, traps_runs: 0, grammar_runs: 0,
  typing_wpm: 52, typing_perfect: 0, traps_best: 0, grammar_best: 0, sentences: 0, memory_boards: 12, memory_clean: 0,
  memory_fastest_ms: null,
  picture_rounds: 0,
  picture_perfect: 0,
  dice_rounds: 0,
  dice_best: 25,
  dice_long: 0,
  swipe_rounds: 0,
  swipe_best: 0,
  swipe_clean: 0,
  guess_solved: 0,
  guess_sharp: 0,
  guess_streak: 0,
  listen_rounds: 0,
  listen_perfect: 0,
  listen_sentences: 0,
  phrasal_rounds: 0,
  phrasal_perfect: 0,
  phrasal_right: 0,
  irregular_rounds: 0,
  irregular_perfect: 0,
  irregular_verbs: 0,
  groups_rounds: 0,
  groups_perfect: 0,
  groups_found: 0,
  tense_rounds: 0,
  tense_perfect: 0,
  tense_solved: 0,
  verb_rounds: 0,
  verb_perfect: 0,
  verb_right: 0,
  mistakes_fixed: 0,
};

const openProfile = async (counts: unknown = COUNTS, preferences: Record<string, unknown> = {}) => {
  const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'en', nickname: 'olena', preferences } });
  fake.rpc.mockImplementation(async (name: string) =>
    name === 'my_achievements' ? { data: counts, error: null } : { data: null, error: { message: `no function ${name}` } },
  );
  render(
    <MemoryRouter>
      <App client={fake.client} />
    </MemoryRouter>,
  );
  await userEvent.click(await screen.findByRole('link', { name: 'Your profile (olena.k@example.com)' }));
  return { fake, section: await screen.findByRole('region', { name: 'Achievements' }) };
};

const headerLink = () => screen.getByRole('link', { name: 'Your profile (olena.k@example.com)' });

describe('achievements on the profile', () => {
  it('shows every badge by game with its level and progress, from the server’s counts', async () => {
    const { fake, section } = await openProfile();
    // Two levels each for streak, regular, explorer, word hunter, long word and speed; one each for daily word, memory boards and dice score.
    expect(await within(section).findByText('Badge levels earned: 15 of 240')).toBeInTheDocument();
    expect(within(section).getByRole('heading', { name: 'Word Builder' })).toBeInTheDocument();
    expect(within(section).getByRole('heading', { name: 'All games' })).toBeInTheDocument();
    const streak = within(section).getByTestId('badge-streak');
    expect(streak).toHaveAttribute('data-level', '2');
    expect(streak).toHaveTextContent('Level 2 of 5');
    expect(streak).toHaveTextContent('8 / 30');
    expect(within(section).getByTestId('badge-memoryFast')).toHaveTextContent('Next: under 60 s');
    expect(within(section).getByTestId('badge-photogenic')).toHaveTextContent('0 / 1');
    // Read on sign-in and again when the profile opened.
    expect(fake.rpc.mock.calls.filter(([name]) => name === 'my_achievements').length).toBeGreaterThanOrEqual(2);
  });

  it('unlocks frames by the levels earned; the picked one goes round the photo and to the account', async () => {
    const { fake, section } = await openProfile();
    await within(section).findByText('Badge levels earned: 15 of 240');
    expect(within(section).getByTestId('frame-none')).toHaveAttribute('aria-pressed', 'true');
    expect(within(section).getByTestId('frame-sky')).toBeDisabled();
    expect(within(section).getByTestId('frame-sky')).toHaveTextContent('Levels needed: 35');
    expect(headerLink().querySelector('[data-frame]')).toBeNull();

    await userEvent.click(within(section).getByTestId('frame-emerald'));
    expect(within(section).getByTestId('frame-emerald')).toHaveAttribute('aria-pressed', 'true');
    expect(headerLink().querySelector('[data-frame]')).toHaveAttribute('data-frame', 'emerald');
    expect(sessionStorage.getItem('sokeeable:avatar-frame')).toBe('emerald');
    await waitFor(() => expect(fake.updates).toContainEqual({ preferences: expect.objectContaining({ avatarFrame: 'emerald' }) }));
  });

  it('takes the account’s frame on sign-in, but shows it only while the badges unlock it', async () => {
    const { section } = await openProfile({ ...COUNTS, results: 0, games: 0, streak: 0, words: 0, long_word: 0, typing_wpm: 0, memory_boards: 0, daily: 0, dice_best: 0 }, { avatarFrame: 'amber' });
    await within(section).findByText('Badge levels earned: 0 of 240');
    await waitFor(() => expect(useAppStore.getState().avatarFrame).toBe('amber'));
    expect(within(section).getByTestId('frame-none')).toHaveAttribute('aria-pressed', 'true');
    expect(headerLink().querySelector('[data-frame]')).toBeNull();
  });

  it('unlocks helpers by their badge; the picked one goes to the account and the home page', async () => {
    const { fake, section } = await openProfile();
    await within(section).findByText('Badge levels earned: 15 of 240');
    expect(within(section).getByTestId('helper-kee')).toHaveAttribute('aria-pressed', 'true');
    // Explorer (4 games) and Word hunter (1,200 words) are reached; Night owl isn't.
    expect(within(section).getByTestId('helper-owl')).toBeDisabled();
    expect(within(section).getByTestId('helper-owl')).toHaveTextContent('Unlocks with “Night owl”, level 1');
    expect(within(section).getByTestId('helper-turtle')).toHaveTextContent('Unlocks with “On fire”, level 3');

    await userEvent.click(within(section).getByTestId('helper-beagle'));
    expect(within(section).getByTestId('helper-beagle')).toHaveAttribute('aria-pressed', 'true');
    expect(within(section).getByTestId('helper-beagle')).toHaveTextContent('In use');
    expect(sessionStorage.getItem('sokeeable:helper')).toBe('beagle');
    await waitFor(() => expect(fake.updates).toContainEqual({ preferences: expect.objectContaining({ helper: 'beagle' }) }));

    await userEvent.click(screen.getAllByRole('link', { name: /Sokeeable/ })[0] as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(document.querySelector('main svg[data-helper]')).toHaveAttribute('data-helper', 'beagle');
  });

  it('takes the account’s helper on sign-in, but shows Kee while the badge is missing', async () => {
    const { section } = await openProfile({ ...COUNTS, games: 0 }, { helper: 'cat' });
    await waitFor(() => expect(useAppStore.getState().helper).toBe('cat'));
    expect(within(section).getByTestId('helper-cat')).toBeDisabled();
    expect(within(section).getByTestId('helper-kee')).toHaveAttribute('aria-pressed', 'true');
  });

  it('says it is reading until the counts arrive, and stays that way when they can’t be read', async () => {
    const { section } = await openProfile(null);
    await act(async () => {});
    expect(within(section).getByText('Reading your badges…')).toBeInTheDocument();
    expect(within(section).getByTestId('badge-streak')).toHaveAttribute('data-level', '0');
  });

  it('opens at the badge a "New badge!" link points at: scrolled to, focused and marked', async () => {
    const scroll = jest.fn();
    Element.prototype.scrollIntoView = scroll;
    const fake = fakeSupabase({ session: { user }, profile: { english_level: 'beginner', ui_language: 'en', nickname: 'olena' } });
    fake.rpc.mockImplementation(async (name: string) =>
      name === 'my_achievements' ? { data: COUNTS, error: null } : { data: null, error: { message: `no function ${name}` } },
    );
    render(
      <MemoryRouter initialEntries={['/profile#badge-streak']}>
        <App client={fake.client} />
      </MemoryRouter>,
    );
    const badge = await screen.findByTestId('badge-streak');
    await waitFor(() => expect(badge).toHaveFocus());
    expect(scroll).toHaveBeenCalledWith({ block: 'center' });
    expect(badge).toHaveAttribute('data-target', 'true');
    expect(badge).toHaveAttribute('id', 'badge-streak');
    expect(screen.getByTestId('badge-wordHunter')).not.toHaveAttribute('data-target');
  });
});
