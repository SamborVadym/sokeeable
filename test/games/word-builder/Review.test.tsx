import type { SupabaseClient } from '@supabase/supabase-js';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { WordBuilder } from '../../../src/games/word-builder/WordBuilder';
import { SavedWordsContext } from '../../../src/games/word-builder/hooks/useSavedWords';
import { MyWordsScreen } from '../../../src/games/word-builder/components/MyWordsScreen';
import { SupabaseContext } from '../../../src/hooks/useSupabase';
import { useAppStore } from '../../../src/store/appStore';

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));

const clientWith = (answers: Record<string, unknown>) => {
  const rpc = jest.fn(async (name: string) => (name in answers ? { data: answers[name], error: null } : { data: null, error: { message: 'no' } }));
  return { rpc, client: { rpc } as unknown as SupabaseClient };
};

const Address = () => {
  const { search } = useLocation();
  return <output data-testid="address">{search}</output>;
};

describe('the word review in Word Builder', () => {
  it('opens from the address, drops the request and starts a round from its end', async () => {
    signIn();
    const user = userEvent.setup();
    const { client } = clientWith({ review_words: { due: 0, words: [] } });
    render(
      <MemoryRouter initialEntries={['/word-builder?play=review']}>
        <SupabaseContext.Provider value={client}>
          <WordBuilder />
          <Address />
        </SupabaseContext.Provider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Word review' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(/^$/));
    await user.click(await screen.findByRole('button', { name: 'Play a round' }));
    expect(await screen.findByRole('timer', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Word review' })).not.toBeInTheDocument();
  });
});

describe('My words', () => {
  const saved = { words: ['apple'], isSaved: () => true, toggle: jest.fn(), remove: jest.fn() };

  it('shows how many words are due and opens the review', async () => {
    signIn();
    const onReview = jest.fn();
    const { client } = clientWith({ review_summary: { due: 3, saved: 5 } });
    render(
      <SupabaseContext.Provider value={client}>
        <SavedWordsContext value={saved}>
          <MyWordsScreen onBack={jest.fn()} onReview={onReview} />
        </SavedWordsContext>
      </SupabaseContext.Provider>,
    );
    expect(await screen.findByText('3 words are due for review today.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(onReview).toHaveBeenCalled();
  });

  it('explains the review while the count is unknown, and has none without Supabase', () => {
    const { client } = clientWith({});
    const { rerender } = render(
      <SupabaseContext.Provider value={client}>
        <SavedWordsContext value={saved}>
          <MyWordsScreen onBack={jest.fn()} onReview={jest.fn()} />
        </SavedWordsContext>
      </SupabaseContext.Provider>,
    );
    expect(screen.getByText(/Review your words/)).toBeInTheDocument();
    rerender(
      <SupabaseContext.Provider value={null}>
        <SavedWordsContext value={saved}>
          <MyWordsScreen onBack={jest.fn()} onReview={jest.fn()} />
        </SavedWordsContext>
      </SupabaseContext.Provider>,
    );
    expect(screen.queryByRole('button', { name: 'Review' })).not.toBeInTheDocument();
  });
});
