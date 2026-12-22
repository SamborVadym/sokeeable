import type { GuessFinish } from '../../../../src/games/guess-the-word/types/guess';
import { markGuess } from '../../../../src/games/guess-the-word/utils/marks';
import { SHARE_URL, shareText } from '../../../../src/games/guess-the-word/utils/share';

const finish = (over: Partial<GuessFinish> = {}): GuessFinish => ({
  word: 'plant',
  meaning: 'A living thing.',
  uk: 'рослина',
  solved: true,
  guesses: [
    { word: 'plate', marks: markGuess('plate', 'plant') },
    { word: 'plant', marks: markGuess('plant', 'plant') },
  ],
  daily: '2026-12-23',
  number: 1,
  ended: false,
  counted: true,
  points: 10,
  ...over,
});

describe('the shared result', () => {
  it('shows the squares, the number and the tries, never the word', () => {
    const text = shareText(finish(), 'Guess the Word');
    expect(text).toBe(['Guess the Word #1 2/6', '', '🟩🟩🟩🟨⬛', '🟩🟩🟩🟩🟩', '', SHARE_URL].join('\n'));
    expect(text).not.toMatch(/plant/i);
  });

  it('says X/6 for a word not found, and has no number in practice', () => {
    expect(shareText(finish({ solved: false, daily: null, number: null }), 'Guess the Word').split('\n')[0]).toBe('Guess the Word X/6');
  });
});
