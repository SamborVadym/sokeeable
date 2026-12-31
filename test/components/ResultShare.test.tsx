import { act, fireEvent, render, screen } from '@testing-library/react';
import { ResultShare } from '../../src/components/ResultShare';
import { LanguageContext } from '../../src/hooks/useI18n';

const URL = 'https://samborvadym.github.io/sokeeable/word-dice?from=share';

const renderShare = ({ language = 'en', result = '🎲 I scored 12 points in Word Dice!', invite }: { language?: 'en' | 'uk'; result?: string | null; invite?: string } = {}) =>
  render(
    <LanguageContext value={language}>
      <ResultShare
        title="Word Dice 🎲"
        result={result}
        detail={result === null ? undefined : 'I made 6 English words from random letters.'}
        about="You make English words from random letters."
        challenge="Can you beat my score?"
        invite={invite}
        url={URL}
      />
    </LanguageContext>,
  );

const telegram = (text: string) => `https://t.me/share/url?url=${encodeURIComponent(`${text}\n${URL}`)}`;

describe('ResultShare', () => {
  it('shows the result, and gives the chat apps the whole text with the challenge and the link', () => {
    renderShare();
    expect(screen.getByRole('heading', { name: 'Share your result' })).toBeInTheDocument();
    expect(screen.getByTestId('result-share').textContent).toBe('🎲 I scored 12 points in Word Dice!\nI made 6 English words from random letters.');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute(
      'href',
      telegram('🎲 I scored 12 points in Word Dice!\nI made 6 English words from random letters.\nCan you beat my score? Play free on Sokeeable:'),
    );
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Viber' })).not.toHaveAttribute('target');
  });

  it('never brags about a score of 0: the game, what it is about and "Give it a try!"', () => {
    renderShare({ result: null });
    expect(screen.getByTestId('result-share').textContent).toBe('Word Dice 🎲\nYou make English words from random letters.');
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', telegram('Word Dice 🎲\nYou make English words from random letters.\nGive it a try! Play free on Sokeeable:'));
  });

  it('takes a game’s own invitation when there is nothing to beat', () => {
    renderShare({ result: null, invite: 'Can you find yours?' });
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', telegram('Word Dice 🎲\nYou make English words from random letters.\nCan you find yours? Play free on Sokeeable:'));
  });

  it('copies the text with the link, and says when that fails', async () => {
    const writeText = jest.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    renderShare();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy result' }));
    });
    expect(writeText).toHaveBeenCalledWith(`🎲 I scored 12 points in Word Dice!\nI made 6 English words from random letters.\nCan you beat my score? Play free on Sokeeable:\n${URL}`);
    expect(screen.getByText(/Copied/)).toBeInTheDocument();
    writeText.mockRejectedValueOnce(new Error('denied'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy result' }));
    });
    expect(screen.getByText(/Couldn’t copy/)).toBeInTheDocument();
  });

  it('speaks the interface language', () => {
    renderShare({ language: 'uk', result: null });
    expect(screen.getByRole('heading', { name: 'Поділися результатом' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', telegram('Word Dice 🎲\nYou make English words from random letters.\nСпробуй і ти! Грай безкоштовно на Sokeeable:'));
  });
});
