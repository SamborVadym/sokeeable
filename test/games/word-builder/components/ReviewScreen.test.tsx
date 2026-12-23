import type { SupabaseClient } from '@supabase/supabase-js';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { ReviewScreen } from '../../../../src/games/word-builder/components/ReviewScreen';
import { SavedWordsContext, type SavedWords } from '../../../../src/games/word-builder/hooks/useSavedWords';
import { useRoundsStore } from '../../../../src/games/word-builder/store/roundsStore';
import { SupabaseContext } from '../../../../src/hooks/useSupabase';
import { useAppStore } from '../../../../src/store/appStore';
import { render } from '../../../mocks/renderInRouter';

const signIn = () => act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'me@example.com' }));

const saved = (words: string[]): SavedWords => ({ words, isSaved: () => true, toggle: jest.fn(), remove: jest.fn() });

type Replies = { queue?: () => unknown; review?: () => unknown };

const clientWith = ({ queue = () => ({ due: 2, words: [] }), review = () => ({ box: 1 }) }: Replies) => {
  const rpc = jest.fn(async (name: string) => {
    const data = name === 'review_words' ? queue() : review();
    return data instanceof Error ? { data: null, error: { message: data.message } } : { data, error: null };
  });
  return { rpc, client: { rpc } as unknown as SupabaseClient };
};

const words = (...list: string[]) => list.map((word) => ({ word, box: 0, reviews: 0 }));

const renderReview = (client: SupabaseClient | null, savedWords: string[] = ['apple', 'bread']) => {
  const props = { onBack: jest.fn(), onPlayRound: jest.fn(), onPlayingChange: jest.fn() };
  const ui = (children: ReactNode) => (
    <SupabaseContext.Provider value={client}>
      <SavedWordsContext value={saved(savedWords)}>{children}</SavedWordsContext>
    </SupabaseContext.Provider>
  );
  render(ui(<ReviewScreen {...props} />));
  return props;
};

beforeEach(() => {
  useRoundsStore.getState().keep({ bigWord: 'seeded', answers: [], translations: { apple: 'яблуко', bread: 'хліб' } });
});

describe('the word review', () => {
  it('asks a signed-out visitor to sign in, and goes back', async () => {
    act(() => useAppStore.getState().setAuth('signedOut', null));
    const props = renderReview(clientWith({}).client);
    expect(screen.getByText(/Sign in to review your saved words/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(useAppStore.getState().dialog).toBe('signIn');
    await userEvent.click(screen.getByRole('button', { name: 'Back to the game' }));
    expect(props.onBack).toHaveBeenCalled();
  });

  it('shows each word, its meaning on request, sends the answers and brings a missed word back once', async () => {
    signIn();
    const user = userEvent.setup();
    const { rpc, client } = clientWith({ queue: () => ({ due: 12, words: words('apple', 'bread') }) });
    const props = renderReview(client);
    expect(screen.getByText('Getting your words…')).toBeInTheDocument();
    expect(await screen.findByTestId('review-word')).toHaveTextContent('apple');
    expect(screen.getByTestId('review-word')).toHaveAttribute('lang', 'en');
    expect(screen.getByText('Word 1 of 2')).toBeInTheDocument();
    expect(props.onPlayingChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole('button', { name: 'Knew it' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show meaning' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('яблуко'));
    expect(within(screen.getByRole('status')).getByText('яблуко')).toHaveAttribute('lang', 'uk');
    await user.click(screen.getByRole('button', { name: 'Didn’t know' }));
    expect(rpc).toHaveBeenCalledWith('review_word', expect.objectContaining({ p_word: 'apple', p_grade: 'again' }));

    expect(screen.getByTestId('review-word')).toHaveTextContent('bread');
    await user.click(screen.getByRole('button', { name: 'Show meaning' }));
    await user.click(screen.getByRole('button', { name: 'Knew it' }));

    expect(screen.getByText('One more time')).toBeInTheDocument();
    expect(screen.getByTestId('review-word')).toHaveTextContent('apple');
    await user.click(screen.getByRole('button', { name: 'Show meaning' }));
    await user.click(screen.getByRole('button', { name: 'Not sure' }));
    // The retry is practice only: two answers were sent, not three.
    expect(rpc.mock.calls.filter(([name]) => name === 'review_word')).toHaveLength(2);

    expect(screen.getByRole('heading', { name: 'Review done' })).toBeInTheDocument();
    expect(screen.getByTestId('mascot-cheer')).toBeInTheDocument();
    expect(screen.getByTestId('review-good')).toHaveTextContent('1');
    expect(screen.getByTestId('review-again')).toHaveTextContent('1');
    expect(screen.getByTestId('review-hard')).toHaveTextContent('0');
    expect(screen.getByText('10 more words are waiting.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    expect(props.onPlayingChange).toHaveBeenLastCalledWith(false);

    await user.click(screen.getByRole('button', { name: 'Review more' }));
    await waitFor(() => expect(rpc.mock.calls.filter(([name]) => name === 'review_words')).toHaveLength(2));
    expect(await screen.findByTestId('review-word')).toHaveTextContent('apple');
  });

  it('offers a round when nothing is left after the review', async () => {
    signIn();
    const user = userEvent.setup();
    const props = renderReview(clientWith({ queue: () => ({ due: 1, words: words('apple') }) }).client);
    await user.click(await screen.findByRole('button', { name: 'Show meaning' }));
    await user.click(screen.getByRole('button', { name: 'Knew it' }));
    expect(screen.getByText(/That’s everything for today/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Play a round' }));
    expect(props.onPlayRound).toHaveBeenCalled();
  });

  it('can be ended early with End game, keeping what was answered', async () => {
    signIn();
    const user = userEvent.setup();
    renderReview(clientWith({ queue: () => ({ due: 2, words: words('apple', 'bread') }) }).client);
    await user.click(await screen.findByRole('button', { name: 'Show meaning' }));
    await user.click(screen.getByRole('button', { name: 'Knew it' }));
    await user.click(screen.getByRole('button', { name: 'End game' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Your answers so far are saved');
    await user.click(within(dialog).getAllByRole('button')[0] as HTMLElement);
    expect(await screen.findByRole('heading', { name: 'Review done' })).toBeInTheDocument();
    expect(screen.getByTestId('review-good')).toHaveTextContent('1');
    expect(screen.getByText('1 more word is waiting.')).toBeInTheDocument();
  });

  it('says when an answer could not be saved', async () => {
    signIn();
    const user = userEvent.setup();
    renderReview(clientWith({ queue: () => ({ due: 2, words: words('apple', 'bread') }), review: () => new Error('offline') }).client);
    await user.click(await screen.findByRole('button', { name: 'Show meaning' }));
    await user.click(screen.getByRole('button', { name: 'Knew it' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Some answers couldn’t be saved');
  });

  it('says when the words cannot be loaded, and tries again', async () => {
    signIn();
    const user = userEvent.setup();
    let fail = true;
    renderReview(clientWith({ queue: () => (fail ? new Error('offline') : { due: 1, words: words('bread') }) }).client);
    expect(await screen.findByRole('alert')).toHaveTextContent('Your words couldn’t be loaded');
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByTestId('review-word')).toHaveTextContent('bread');
  });

  it('says when everything is reviewed for today, or nothing is saved', async () => {
    signIn();
    const props = renderReview(clientWith({ queue: () => ({ due: 0, words: [] }) }).client);
    expect(await screen.findByText(/All caught up/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Play a round' }));
    expect(props.onPlayRound).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Back to the game' }));
    expect(props.onBack).toHaveBeenCalled();
  });

  it('points to saving words when none are saved', async () => {
    signIn();
    renderReview(clientWith({ queue: () => ({ due: 0, words: [] }) }).client, []);
    expect(await screen.findByText(/No saved words yet/)).toBeInTheDocument();
  });
});
