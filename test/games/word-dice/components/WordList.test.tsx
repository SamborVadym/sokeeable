import { act, render, screen } from '@testing-library/react';
import { WordList } from '../../../../src/games/word-dice/components/WordList';
import { useAppStore } from '../../../../src/store/appStore';

describe('the words of a Word Dice round', () => {
  it('come with their translations at pre-intermediate and below, and in English only above it or signed out', () => {
    act(() => useAppStore.getState().setAuth('signedIn', { id: 'u1', email: 'a@b.c' }));
    act(() => useAppStore.getState().setLevel('pre-intermediate'));
    render(<WordList words={[{ word: 'cat', uk: 'кіт' }]} />);
    expect(screen.getByText('кіт')).toHaveAttribute('lang', 'uk');
    act(() => useAppStore.getState().setLevel('intermediate'));
    expect(screen.queryByText('кіт')).not.toBeInTheDocument();
    act(() => useAppStore.getState().setLevel('beginner'));
    expect(screen.getByText('кіт')).toBeInTheDocument();
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(screen.queryByText('кіт')).not.toBeInTheDocument();
    expect(screen.getByText('cat')).toBeInTheDocument();
  });
});
