import { GAMES } from '../../src/data/games';
import { en } from '../../src/locales/en/app';
import { uk } from '../../src/locales/uk/app';
import { ACCENT_CLASSES } from '../../src/utils/games';

describe('the game registry', () => {
  it('has unique ids and unique routes that start with a slash', () => {
    expect(new Set(GAMES.map(({ id }) => id)).size).toBe(GAMES.length);
    expect(new Set(GAMES.map(({ path }) => path)).size).toBe(GAMES.length);
    GAMES.forEach(({ path }) => expect(path).toMatch(/^\/[a-z-]+$/));
  });

  it('lists Word Builder, Typing Speed Test, Grammar Quiz, English Traps, Sentence Builder, Memory Match, Picture Match, Word Dice, Swipe Cards, Guess the Word, Listen & Type, Phrasal Verbs, Irregular Verbs, Word Groups, Tense Detective, Verb Shuffle and My Mistakes', () => {
    expect(GAMES.map(({ id }) => id)).toEqual(['word-builder', 'typing-speed-test', 'grammar-quiz', 'english-traps', 'sentence-builder', 'memory-match', 'picture-match', 'word-dice', 'swipe-cards', 'guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups', 'tense-detective', 'verb-shuffle', 'my-mistakes']);
  });

  it.each(GAMES)('has texts in every language and an accent for $id', ({ id, accent }) => {
    [en, uk].forEach((catalog) => {
      expect(catalog).toHaveProperty([`game.${id}.title`]);
      expect(catalog).toHaveProperty([`game.${id}.description`]);
    });
    expect(ACCENT_CLASSES).toHaveProperty([accent]);
  });
});
