import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Mascot } from '../../src/components/Mascot';
import { MascotCheer } from '../../src/components/MascotCheer';
import { MascotLoading } from '../../src/components/MascotLoading';
import { SupabaseContext } from '../../src/hooks/useSupabase';
import { useAppStore } from '../../src/store/appStore';
import type { HelperId, MascotMood } from '../../src/types/mascot';

const MOODS: MascotMood[] = ['neutral', 'happy', 'encourage', 'thinking'];
const HELPERS: HelperId[] = ['kee', 'cat', 'bunny', 'beagle', 'owl', 'fox', 'lion', 'turtle'];

describe('Mascot', () => {
  it.each(MOODS)('draws Kee %s, hidden from screen readers', (mood) => {
    const { container } = render(<Mascot mood={mood} size={40} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('data-mood', mood);
    expect(svg).toHaveAttribute('width', '40');
  });

  it('is neutral Kee by default', () => {
    const { container } = render(<Mascot />);
    expect(container.querySelector('svg')).toHaveAttribute('data-mood', 'neutral');
    expect(container.querySelector('svg')).toHaveAttribute('data-helper', 'kee');
  });

  it.each(HELPERS.flatMap((helper) => MOODS.map((mood) => [helper, mood] as const)))('draws %s %s', (helper, mood) => {
    const { container } = render(<Mascot helper={helper} mood={mood} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('data-helper', helper);
    expect(svg).toHaveAttribute('data-mood', mood);
    expect(svg?.querySelectorAll('path, circle, ellipse, rect').length).toBeGreaterThan(5);
  });
});

describe('MascotCheer', () => {
  it('says a happy line after a good round', () => {
    render(<MascotCheer mood="happy" seed={0} />, { wrapper: MemoryRouter });
    expect(screen.getByText('Brilliant! Keep it going.')).toBeInTheDocument();
    expect(screen.getByTestId('mascot-cheer').querySelector('svg')).toHaveAttribute('data-mood', 'happy');
  });

  it('is Kee unless the player picked a helper their badges unlock', () => {
    useAppStore.setState({ helper: 'cat' });
    const { unmount } = render(<MascotCheer mood="happy" seed={0} />, { wrapper: MemoryRouter });
    expect(screen.getByTestId('mascot-cheer').querySelector('svg')).toHaveAttribute('data-helper', 'kee');
    unmount();
    useAppStore.setState({ auth: { status: 'signedIn', account: { id: 'u1', email: 'a@b.c' } } } as never);
    useAppStore.getState().setAchievements('u1', { games: 2 } as never);
    render(<MascotCheer mood="happy" seed={0} />, { wrapper: MemoryRouter });
    expect(screen.getByTestId('mascot-cheer').querySelector('svg')).toHaveAttribute('data-helper', 'cat');
  });

  it('says a kind line after a weak round', () => {
    render(<MascotCheer mood="encourage" seed={1} />, { wrapper: MemoryRouter });
    expect(screen.getByText('So close! Have another go.')).toBeInTheDocument();
  });

  it('counts the finished round of the open game once, for the visit statistics', async () => {
    const rpc = jest.fn(async (_name: string, _args?: unknown) => ({ data: null, error: null }));
    const { rerender } = render(
      <SupabaseContext.Provider value={{ rpc } as unknown as SupabaseClient}>
        <MemoryRouter initialEntries={['/word-dice']}>
          <MascotCheer mood="happy" seed={0} />
        </MemoryRouter>
      </SupabaseContext.Provider>,
    );
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('record_visit', expect.objectContaining({ p_kind: 'round', p_target: 'word-dice' })));
    rerender(
      <SupabaseContext.Provider value={{ rpc } as unknown as SupabaseClient}>
        <MemoryRouter initialEntries={['/word-dice']}>
          <MascotCheer mood="happy" seed={2} />
        </MemoryRouter>
      </SupabaseContext.Provider>,
    );
    expect(rpc.mock.calls.filter(([name]) => name === 'record_visit')).toHaveLength(1);
  });
});

describe('MascotLoading', () => {
  it('shows Kee thinking beside the text', () => {
    const { container } = render(<MascotLoading text="Loading the game…" />);
    expect(screen.getByText('Loading the game…')).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('data-mood', 'thinking');
    expect(container.querySelector('svg')).toHaveAttribute('width', '48');
    expect(screen.getByRole('status')).toHaveTextContent('Loading the game…');
  });

  it('shows a big, bobbing Kee for a whole page', () => {
    const { container } = render(<MascotLoading text="Loading the game…" size="page" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading the game…');
    expect(container.querySelector('svg')).toHaveAttribute('width', '128');
    expect(container.querySelector('svg')).toHaveClass('kee-bob');
  });
});
