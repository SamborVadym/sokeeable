import answers from '../../../../src/games/guess-the-word/data/answers.json';
import type { GuessFinish } from '../../../../src/games/guess-the-word/types/guess';
import { markGuess } from '../../../../src/games/guess-the-word/utils/marks';
import { parseSkip, shareSquares, shareUrl, WORD_GROUPS, wordGroup } from '../../../../src/games/guess-the-word/utils/share';

const finish = (over: Partial<GuessFinish> = {}): GuessFinish => ({
  word: 'plant',
  meaning: 'A living thing.',
  uk: 'рослина',
  solved: true,
  guesses: [
    { word: 'plate', marks: markGuess('plate', 'plant') },
    { word: 'plant', marks: markGuess('plant', 'plant') },
  ],
  daily: null,
  number: null,
  ended: false,
  counted: true,
  points: 10,
  ...over,
});

describe('the shared result', () => {
  it('shows a blank line and the squares of each try, never the word', () => {
    const lines = shareSquares(finish());
    expect(lines).toEqual(['', '🟩🟩🟩🟨🟥', '🟩🟩🟩🟩🟩']);
    expect(lines.join('\n')).not.toMatch(/plant/i);
  });
});

describe('the friend’s link', () => {
  it('names a group that many words share, so it never gives the word away', () => {
    const sizes = new Map<number, number>();
    for (const { word } of answers) sizes.set(wordGroup(word), (sizes.get(wordGroup(word)) ?? 0) + 1);
    expect(sizes.size).toBe(WORD_GROUPS);
    expect(Math.min(...sizes.values())).toBeGreaterThanOrEqual(5);
    expect(shareUrl('plant')).toBe('https://samborvadym.github.io/sokeeable/guess-the-word?skip=13&from=share');
  });

  it('reads only a real group from the address', () => {
    expect(parseSkip('0')).toBe(0);
    expect(parseSkip('31')).toBe(31);
    expect(parseSkip('32')).toBeNull();
    expect(parseSkip('-1')).toBeNull();
    expect(parseSkip('abc')).toBeNull();
    expect(parseSkip(null)).toBeNull();
  });
});
