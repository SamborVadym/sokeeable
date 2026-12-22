import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DICE, isPath, MAX_LETTERS, pointsFor, rollBoard, tileForLetter, TILES, wordOf } from '../../../../src/games/word-dice/utils/grid';

const TILES_OF = ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'];

describe('the dice', () => {
  it('are the database’s dice', () => {
    const sql = readFileSync(join(__dirname, '../../../../supabase/migrations/20261219210000_word_dice.sql'), 'utf8');
    const body = /create function public\.dice_set\(\)[\s\S]*?select array\[([\s\S]*?)\];/.exec(sql)?.[1] ?? '';
    expect([...body.matchAll(/'([A-Z]{6})'/g)].map((match) => match[1])).toEqual(DICE);
  });

  it('are 16 dice of six faces, with one Qu face', () => {
    expect(DICE).toHaveLength(TILES);
    DICE.forEach((die) => expect(die).toMatch(/^[A-Z]{6}$/));
    expect(DICE.join('').split('Q')).toHaveLength(2);
  });

  it('roll a board of 16 tiles in lower case, the Q face as "qu"', () => {
    const always = rollBoard(() => 0);
    expect(always).toHaveLength(TILES);
    always.forEach((tile) => expect(tile).toMatch(/^([a-pr-z]|qu)$/));
    let n = 0;
    const board = rollBoard(() => {
      n += 1;
      return (n * 0.137) % 1;
    });
    expect(board).toHaveLength(TILES);
    expect(rollBoard(() => 0.999).every((tile) => tile.length >= 1)).toBe(true);
  });

  it('shows the Qu face as "qu"', () => {
    // Every die shows its fourth face, and the Qu die's fourth face is Q.
    expect(rollBoard(() => 0.5)).toContain('qu');
    expect(rollBoard(() => 0.5)).not.toContain('q');
  });
});

describe('words on the board', () => {
  it('may use any tiles in any order, each once', () => {
    expect(isPath([0, 15, 3])).toBe(true);
    expect(isPath([])).toBe(false);
    expect(isPath([1, 1])).toBe(false);
    expect(isPath([16])).toBe(false);
    expect(isPath([1.5])).toBe(false);
  });

  it('spell the picked tiles in order', () => {
    expect(wordOf(TILES_OF, [0, 1, 2])).toBe('cat');
    expect(wordOf(TILES_OF, [4, 5, 2])).toBe('quit');
  });

  it('score a point for each letter after the second, at most 5, for 3 to 10 letters', () => {
    expect(pointsFor('at')).toBe(0);
    expect(pointsFor('cat')).toBe(1);
    expect(pointsFor('cats')).toBe(2);
    expect(pointsFor('player')).toBe(4);
    expect(pointsFor('playing')).toBe(5);
    expect(pointsFor('animation')).toBe(5);
    expect(pointsFor('a'.repeat(MAX_LETTERS))).toBe(5);
    expect(pointsFor('a'.repeat(MAX_LETTERS + 1))).toBe(0);
  });

  it('take a typed letter from the first free tile that shows it', () => {
    expect(tileForLetter(TILES_OF, [], 'a')).toBe(1);
    expect(tileForLetter(TILES_OF, [1], 'a')).toBe(7);
    expect(tileForLetter(TILES_OF, [1, 7], 'a')).toBeNull();
    expect(tileForLetter(TILES_OF, [], 'q')).toBe(4);
    expect(tileForLetter(TILES_OF, [], 'z')).toBeNull();
  });
});
