import { gameShareUrl, shareMessage, SITE_URL } from '../../src/utils/resultShare';

describe('a shared result', () => {
  it('links to the game’s start page, marked as shared, after the game’s own parameters', () => {
    expect(gameShareUrl('/word-dice')).toBe(`${SITE_URL}/word-dice?from=share`);
    expect(gameShareUrl('/guess-the-word', { skip: '13' })).toBe(`${SITE_URL}/guess-the-word?skip=13&from=share`);
  });

  it('puts the line asking a friend to try after a blank line', () => {
    expect(shareMessage(['Word Dice 🎲', '12 points'], 'Try it too:')).toBe('Word Dice 🎲\n12 points\n\nTry it too:');
  });

  it('gives the first line, the game’s name, the site’s name', () => {
    expect(shareMessage(['Word Dice 🎲', '12 points'], 'Try it too:', (game) => `${game} on Sokeeable`)).toBe('Word Dice 🎲 on Sokeeable\n12 points\n\nTry it too:');
  });
});
