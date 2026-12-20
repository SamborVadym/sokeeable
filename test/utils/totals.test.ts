import { GAME_IDS, parseTotals, tenthsOfSecond } from '../../src/utils/totals';
import { GAMES } from '../../src/data/games';

const GOOD = {
  rounds: 600,
  tests: 12,
  words_found: 9000,
  best_words: [{ minutes: 3, words: 41 }],
  best_wpm: [{ seconds: 60, wpm: 85.5 }],
  games: { 'word-dice': 4, 'word-builder': 600, 'picture-match': 0, 'typing-speed-test': 12, 'a-new-game': 3 },
  memory_fastest_ms: 41_250,
  dice_best: 37,
};

describe('parseTotals', () => {
  it('reads the database answer as records, the games in the home page’s order and only those played', () => {
    expect(parseTotals(GOOD)).toEqual({
      rounds: 600,
      tests: 12,
      wordsFound: 9000,
      bestWords: [{ minutes: 3, words: 41 }],
      bestWpm: [{ seconds: 60, wpm: 85.5 }],
      games: [
        { game: 'word-builder', count: 600 },
        { game: 'typing-speed-test', count: 12 },
        { game: 'word-dice', count: 4 },
      ],
      memoryFastestMs: 41_250,
      diceBest: 37,
    });
  });

  it('reads records not set yet as null', () => {
    expect(parseTotals({ ...GOOD, games: {}, memory_fastest_ms: null, dice_best: null })).toMatchObject({
      games: [],
      memoryFastestMs: null,
      diceBest: null,
    });
  });

  it.each([
    ['not an object', 'x'],
    ['null', null],
    ['a negative count', { ...GOOD, rounds: -1 }],
    ['a missing count', { ...GOOD, tests: undefined }],
    ['records that are not a list', { ...GOOD, best_words: 'x' }],
    ['a record that is not an object', { ...GOOD, best_wpm: ['x'] }],
    ['a record with a bad number', { ...GOOD, best_wpm: [{ seconds: 60, wpm: 'fast' }] }],
    ['no games (before the migration)', { ...GOOD, games: undefined }],
    ['a bad game count', { ...GOOD, games: { 'word-builder': 'many' } }],
    ['a bad Memory Match record', { ...GOOD, memory_fastest_ms: 'fast' }],
    ['a missing Word Dice record', { ...GOOD, dice_best: undefined }],
  ])('rejects %s', (_name, value) => {
    expect(parseTotals(value)).toBeNull();
  });
});

describe('totals helpers', () => {
  it('lists every game of the registry, in its order', () => {
    expect(GAME_IDS).toEqual(GAMES.map(({ id }) => id));
  });

  it('cuts milliseconds to tenths of a second', () => {
    expect(tenthsOfSecond(41_299)).toBe(41.2);
  });
});
