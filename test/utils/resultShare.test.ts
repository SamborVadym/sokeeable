import { gameShareUrl, shareLines, shareMessage, SITE_URL } from '../../src/utils/resultShare';

describe('a shared result', () => {
  it('links to the game’s start page, marked as shared, after the game’s own parameters', () => {
    expect(gameShareUrl('/word-dice')).toBe(`${SITE_URL}/word-dice?from=share`);
    expect(gameShareUrl('/guess-the-word', { skip: '13' })).toBe(`${SITE_URL}/guess-the-word?skip=13&from=share`);
  });

  it('says the result and what the player did, else what the game is about', () => {
    const parts = { title: 'Word Dice 🎲', result: '🎲 I scored 12 points in Word Dice!', about: 'You make English words.' };
    expect(shareLines({ ...parts, detail: 'I made 6 words.' })).toEqual(['🎲 I scored 12 points in Word Dice!', 'I made 6 words.']);
    expect(shareLines(parts)).toEqual(['🎲 I scored 12 points in Word Dice!', 'You make English words.']);
  });

  it('gives the game’s name and what it is about when there is no result, and any extra lines after', () => {
    expect(shareLines({ title: 'Guess the Word 🟩', result: null, about: 'Six tries.', extra: ['', '🟥🟥'] })).toEqual(['Guess the Word 🟩', 'Six tries.', '', '🟥🟥']);
  });

  it('puts the call to play right under the lines', () => {
    expect(shareMessage(['🎲 I scored 12 points in Word Dice!', 'I made 6 words.'], 'Can you beat my score? Play free on Sokeeable:')).toBe(
      '🎲 I scored 12 points in Word Dice!\nI made 6 words.\nCan you beat my score? Play free on Sokeeable:',
    );
  });
});
