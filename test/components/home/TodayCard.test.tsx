import type { SupabaseClient } from '@supabase/supabase-js';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { TodayCard } from '../../../src/components/home/TodayCard';
import { useReviewSummary } from '../../../src/hooks/useReviewSummary';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';
import { render } from '../../mocks/renderInRouter';
import { localTime, nextUtcDay } from '../../../src/utils/utcClock';

const nextWord = localTime(nextUtcDay(new Date()), 'en');

describe('the Today card’s word review', () => {
  it('says how many saved words are waiting and links to the review', () => {
    render(<TodayCard progress={null} review={{ due: 4, saved: 9 }} />);
    expect(screen.getByText('Saved words waiting for you: 4')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review your saved words' })).toHaveAttribute('href', '/word-builder?play=review');
  });

  it('says when everything is reviewed, and is left out without saved words', () => {
    const { rerender } = render(<TodayCard progress={null} review={{ due: 0, saved: 9 }} />);
    expect(screen.getByText('All caught up for today.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Review your saved words' })).not.toBeInTheDocument();
    rerender(<TodayCard progress={null} />);
    expect(screen.queryByText('Word review')).not.toBeInTheDocument();
  });
});

describe('the Today card’s word of the day', () => {
  it('offers the word of the day until it is played', () => {
    render(<TodayCard progress={null} />);
    expect(screen.getByRole('link', { name: 'Play the word of the day' })).toHaveAttribute('href', '/guess-the-word');
  });

  it('once played, says how it went and offers a practice word instead', () => {
    const { rerender } = render(<TodayCard progress={null} dailyWord={{ solved: true, tries: 3 }} />);
    expect(screen.getByText(`Done: found on try 3 of 6. A new word comes at ${nextWord}.`)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Play the word of the day' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Practice with another hidden word' })).toHaveAttribute('href', '/guess-the-word?play=round');
    rerender(<TodayCard progress={null} dailyWord={{ solved: false, tries: 6 }} />);
    expect(screen.getByText(`Done for today: not found this time. A new word comes at ${nextWord}.`)).toBeInTheDocument();
  });
});

describe('useReviewSummary', () => {
  const wrapper = (client: SupabaseClient | null) => ({ children }: { children: ReactNode }) => (
    <SupabaseContext.Provider value={client}>{children}</SupabaseContext.Provider>
  );

  it('reads the counts once signed in', async () => {
    const rpc = jest.fn(async () => ({ data: { due: 2, saved: 3 }, error: null }));
    const { result } = renderHook(() => useReviewSummary(), { wrapper: wrapper({ rpc } as unknown as SupabaseClient) });
    expect(result.current).toBeNull();
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));
    await waitFor(() => expect(result.current).toEqual({ due: 2, saved: 3 }));
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(result.current).toBeNull();
  });

  it('stays null without Supabase', () => {
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));
    const { result } = renderHook(() => useReviewSummary(), { wrapper: wrapper(null) });
    expect(result.current).toBeNull();
  });
});
