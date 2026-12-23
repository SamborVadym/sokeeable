import answers from '../../../../src/games/guess-the-word/data/answers.json';
import type { GuessFinish } from '../../../../src/games/guess-the-word/types/guess';
import { markGuess } from '../../../../src/games/guess-the-word/utils/marks';
import { parseSkip, SHARE_URL, shareMessage, shareText, shareUrl, WORD_GROUPS, wordGroup } from '../../../../src/games/guess-the-word/utils/share';

const INVITE = 'Try it too, you’ll get a different word:';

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
  it('shows the squares, the tries and a link for a friend, never the word', () => {
    const text = shareText(finish(), 'Guess the Word', INVITE);
    expect(text).toBe(['Guess the Word 2/6', '', '🟩🟩🟩🟨🟥', '🟩🟩🟩🟩🟩', '', INVITE, `${SHARE_URL}?skip=${wordGroup('plant')}`].join('\n'));
    expect(text).not.toMatch(/plant/i);
    expect(shareMessage(finish(), 'Guess the Word', INVITE)).toBe(text.slice(0, text.lastIndexOf('\n')));
  });

  it('says X/6 for a word not found, and the number of a word of the day', () => {
    expect(shareMessage(finish({ solved: false }), 'Guess the Word', INVITE).split('\n')[0]).toBe('Guess the Word X/6');
    expect(shareMessage(finish({ daily: '2026-12-23', number: 1 }), 'Guess the Word', INVITE).split('\n')[0]).toBe('Guess the Word #1 2/6');
  });
});

describe('the friend’s link', () => {
  it('names a group that many words share, so it never gives the word away', () => {
    const sizes = new Map<number, number>();
    for (const { word } of answers) sizes.set(wordGroup(word), (sizes.get(wordGroup(word)) ?? 0) + 1);
    expect(sizes.size).toBe(WORD_GROUPS);
    expect(Math.min(...sizes.values())).toBeGreaterThanOrEqual(5);
    expect(shareUrl('plant')).toBe(`${SHARE_URL}?skip=13`);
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
