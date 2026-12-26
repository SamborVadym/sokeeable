import { act, fireEvent, screen, within } from '@testing-library/react';
import { render } from '../../mocks/renderInRouter';
import { EnglishTraps } from '../../../src/games/english-traps/EnglishTraps';
import { FALLBACK_TRAPS } from '../../../src/games/english-traps/data/fallbackTraps';
import type { Trap } from '../../../src/games/english-traps/types/traps';
import { useAppStore } from '../../../src/store/appStore';
import { LanguageContext } from '../../../src/hooks/useI18n';

const renderGame = (language: 'en' | 'uk' = 'en') =>
  render(
    <LanguageContext value={language}>
      <EnglishTraps />
    </LanguageContext>,
  );

const current = () => FALLBACK_TRAPS.find((item) => item.prompt === screen.getByRole('heading', { level: 2 }).textContent) as Trap;
const answer = (right: boolean) => {
  const trap = current();
  fireEvent.click(screen.getByRole('button', { name: trap.options[right ? trap.correctIndex : (trap.correctIndex + 1) % 4] as string }));
};

describe('English Traps', () => {
  it('plays ten traps with an explanation and example after each, then the results', async () => {
    renderGame();
    expect(screen.getByRole('heading', { name: 'English Traps' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByRole('heading', { level: 2 });
    expect(screen.getByText(/^Trap 1 of 10 · /)).toBeInTheDocument();

    const first = current();
    answer(false);
    expect(screen.getByText(`Caught! The right answer is: ${first.options[first.correctIndex]}`)).toBeInTheDocument();
    expect(screen.getByText(first.explanationEn)).toHaveAttribute('lang', 'en');
    expect(screen.getByText(first.example)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Next trap' }));

    for (let step = 2; step <= 10; step += 1) {
      answer(true);
      expect(screen.getByText('Correct!')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: step === 10 ? 'See the results' : 'Next trap' }));
    }

    expect(screen.getByTestId('traps-score')).toHaveTextContent('9 of 10 right');
    expect(screen.getByTestId('result-share')).toHaveTextContent('English Traps 🪤 9 of 10 right');
    expect(screen.getByTestId('result-share')).not.toHaveTextContent('Try it too');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', expect.stringContaining(encodeURIComponent('https://samborvadym.github.io/sokeeable/english-traps?from=share')));
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
    const review = screen.getByRole('heading', { name: 'Review these' }).parentElement as HTMLElement;
    expect(within(review).getByText(first.prompt)).toBeInTheDocument();
    expect(within(review).getByText(first.explanationEn)).toBeInTheDocument();
    expect(within(review).getByText(`Right answer: ${first.options[first.correctIndex]}`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'By kind of trap' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(await screen.findByText(/^Trap 1 of 10 · /)).toBeInTheDocument();
  });

  it('speaks Ukrainian, and praises a perfect round', async () => {
    renderGame('uk');
    fireEvent.click(screen.getByRole('button', { name: 'Почати' }));
    await screen.findByRole('heading', { level: 2 });
    for (let step = 1; step <= 10; step += 1) {
      answer(true);
      fireEvent.click(screen.getByRole('button', { name: step === 10 ? 'Подивитися результати' : 'Наступна пастка' }));
    }
    expect(screen.getByText('Жодна пастка тебе не впіймала. Чудово!')).toBeInTheDocument();
  });

  it('explains in Ukrainian in the Ukrainian interface at pre-intermediate and below, else in English', async () => {
    act(() => useAppStore.getState().setLevel('pre-intermediate'));
    renderGame('uk');
    fireEvent.click(screen.getByRole('button', { name: 'Почати' }));
    await screen.findByRole('heading', { level: 2 });
    const trap = current();
    answer(false);
    expect(screen.getByText(trap.explanationUk)).toHaveAttribute('lang', 'uk');
    act(() => useAppStore.getState().setLevel('intermediate'));
    expect(screen.getByText(trap.explanationEn)).toHaveAttribute('lang', 'en');
    act(() => useAppStore.getState().setLevel('pre-intermediate'));
    expect(screen.getByText(trap.explanationUk)).toBeInTheDocument();
    act(() => useAppStore.getState().setAuth('signedOut', null));
    expect(screen.getByText(trap.explanationEn)).toHaveAttribute('lang', 'en');
    expect(screen.queryByText(trap.explanationUk)).not.toBeInTheDocument();
  });

  it('can be ended at any trap, after a question', async () => {
    renderGame();
    expect(screen.queryByRole('button', { name: 'End game' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByRole('heading', { level: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    expect(screen.getByRole('dialog', { name: 'End the game?' })).toHaveTextContent('This run stops here');
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByTestId('traps-ended')).toHaveTextContent('You ended this round early');
    expect(screen.getByTestId('traps-score')).toHaveTextContent('0 of 0 right');
    expect(screen.queryByText('No trap caught you. Great work!')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'By kind of trap' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('result-share')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/');
  });

  it('ends with the traps answered, and Play again starts a new run with a new streak', async () => {
    renderGame();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByRole('heading', { level: 2 });
    answer(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next trap' }));
    answer(true);
    expect(screen.getByText(/Streak: 2/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'End game' }));
    fireEvent.click(screen.getByRole('button', { name: 'End it' }));
    expect(screen.getByTestId('traps-score')).toHaveTextContent('2 of 2 right');
    expect(screen.queryByTestId('traps-run-streak')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(await screen.findByText(/^Trap 1 of 10 · /)).toBeInTheDocument();
    answer(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next trap' }));
    expect(screen.getByText(/Streak: 1/)).toBeInTheDocument();
  });
});
