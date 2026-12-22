import type { Path, Tile } from '../types/dice';

/** The grid is 4 × 4. */
const SIZE = 4;
export const TILES = SIZE * SIZE;
/** Words have 3 to 10 letters (Vadym; up to 7 until 2026-12-22). */
export const MIN_LETTERS = 3;
export const MAX_LETTERS = 10;
/** Letters that still add points: a longer word scores like a 7-letter one (Vadym: longer words allowed, not worth more). */
export const MAX_SCORED_LETTERS = 7;

/**
 * Word Dice's own 16 dice, six faces each ("Q" is the "Qu" face). Vowels sit on several dice so a board always has
 * some; "Qu" shares a die with K and W. The database rolls the same dice (`dice_set()` in the Word Dice migration;
 * a test keeps the two equal).
 */
export const DICE: readonly string[] = [
  'AAEEIO', 'AEIOUE', 'EEIOAU', 'AEIORT',
  'RSTLNE', 'RSTLNA', 'TNSRDE', 'LNRSTE',
  'CDMPBA', 'CHMPSE', 'BFGHKO', 'WYPFMI',
  'NDTRSL', 'EAOITN', 'GLDRSI', 'AEKQUW',
];

const isTile = (value: number): boolean => Number.isInteger(value) && value >= 0 && value < TILES;

/** Whether a word can be made from these tiles: real tiles, in any order, none used twice. */
export const isPath = (path: Path): boolean => path.length > 0 && path.every(isTile) && new Set(path).size === path.length;

/** The word the tiles spell, in the order they were picked. */
export const wordOf = (tiles: readonly Tile[], path: Path): string => path.map((i) => tiles[i] ?? '').join('');

/** Points for a word: one for each letter after the second, at most 5 (3 letters 1, 4 letters 2 ... 7 to 10 letters 5). */
export const pointsFor = (word: string): number =>
  word.length >= MIN_LETTERS && word.length <= MAX_LETTERS ? Math.min(word.length, MAX_SCORED_LETTERS) - 2 : 0;

/** A random board: the dice in a random order, each showing a random face. `random` returns [0, 1), like Math.random. */
export const rollBoard = (random: () => number): Tile[] => {
  const dice = [...DICE];
  for (let i = dice.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [dice[i], dice[j]] = [dice[j] as string, dice[i] as string];
  }
  return dice.map((die) => {
    const face = die[Math.floor(random() * die.length)] as string;
    return face === 'Q' ? 'qu' : face.toLowerCase();
  });
};

/**
 * The tile a typed letter takes: the first free tile that shows it. A "u" right after a "q" belongs to the Qu tile,
 * so typing "q" takes the Qu tile and the "u" after it is skipped. Null when no free tile shows the letter.
 */
export const tileForLetter = (tiles: readonly Tile[], path: Path, letter: string): number | null => {
  const face = letter === 'q' ? 'qu' : letter;
  const index = tiles.findIndex((tile, i) => tile === face && !path.includes(i));
  return index === -1 ? null : index;
};
