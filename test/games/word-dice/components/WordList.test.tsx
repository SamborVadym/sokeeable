import { act, render, screen } from '@testing-library/react';
import { WordList } from '../../../../src/games/word-dice/components/WordList';
import { useAppStore } from '../../../../src/store/appStore';

describe('the words of a Word Dice round', () => {
  it('come with their translations signed in, and in English only signed out', () => {
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'a@b.c' }));
    render(<WordList words={[{ word: 'cat', uk: 'кіт' }]} />);
    expect(screen.getByText('кіт')).toHaveAttribute('lang', 'uk');
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(screen.queryByText('кіт')).not.toBeInTheDocument();
    expect(screen.getByText('cat')).toBeInTheDocument();
  });
});
