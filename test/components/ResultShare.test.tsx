import { act, fireEvent, render, screen } from '@testing-library/react';
import { ResultShare } from '../../src/components/ResultShare';
import { LanguageContext } from '../../src/hooks/useI18n';

const URL = 'https://samborvadym.github.io/sokeeable/word-dice?from=share';

const renderShare = (language: 'en' | 'uk' = 'en', invite?: string) =>
  render(
    <LanguageContext value={language}>
      <ResultShare lines={['Word Dice 🎲', '12 points']} url={URL} invite={invite} />
    </LanguageContext>,
  );

describe('ResultShare', () => {
  it('shows only the result, and gives the chat apps the whole text with the invitation and the link', () => {
    renderShare();
    expect(screen.getByRole('heading', { name: 'Share your result' })).toBeInTheDocument();
    expect(screen.getByTestId('result-share').textContent).toBe('Word Dice 🎲\n12 points');
    const message = encodeURIComponent(`Word Dice 🎲 on Sokeeable\n12 points\n\nTry it too:\n${URL}`);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', `https://t.me/share/url?url=${message}`);
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Viber' })).not.toHaveAttribute('target');
  });

  it('copies the text with the link, and says when that fails', async () => {
    const writeText = jest.fn(async () => {});
    Object.assign(navigator, { clipboard: { writeText } });
    renderShare();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy result' }));
    });
    expect(writeText).toHaveBeenCalledWith(`Word Dice 🎲 on Sokeeable\n12 points\n\nTry it too:\n${URL}`);
    expect(screen.getByText(/Copied/)).toBeInTheDocument();
    writeText.mockRejectedValueOnce(new Error('denied'));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy result' }));
    });
    expect(screen.getByText(/Couldn’t copy/)).toBeInTheDocument();
  });

  it('speaks the interface language and takes a game’s own invitation', () => {
    renderShare('uk', 'Спробуй і ти, тобі випаде інше слово:');
    expect(screen.getByRole('heading', { name: 'Поділися результатом' })).toBeInTheDocument();
    const message = encodeURIComponent(`Word Dice 🎲 на Sokeeable\n12 points\n\nСпробуй і ти, тобі випаде інше слово:\n${URL}`);
    expect(screen.getByRole('link', { name: 'Telegram' })).toHaveAttribute('href', `https://t.me/share/url?url=${message}`);
  });
});
