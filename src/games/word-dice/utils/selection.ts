import type { Path, Tile } from '../types/dice';
import { MAX_LETTERS, tileForLetter, wordOf } from './grid';

/**
 * A tap on a tile: a free tile adds its letter (while the word has room: 10 letters at most), the last picked tile is
 * taken back, and any other picked tile does nothing (Clear and ⌫ undo the rest).
 */
export const pickTile = (tiles: readonly Tile[], path: Path, tile: number): number[] => {
  if (path.at(-1) === tile) return path.slice(0, -1);
  if (path.includes(tile) || tile < 0 || tile >= tiles.length) return [...path];
  return wordOf(tiles, [...path, tile]).length > MAX_LETTERS ? [...path] : [...path, tile];
};

/** A typed letter takes the first free tile that shows it ("u" right after the Qu tile is part of it). */
export const typeLetter = (tiles: readonly Tile[], path: Path, letter: string): number[] => {
  const last = path.at(-1);
  if (letter === 'u' && last !== undefined && tiles[last] === 'qu') return [...path];
  const tile = tileForLetter(tiles, path, letter);
  return tile === null ? [...path] : pickTile(tiles, path, tile);
};

/** ⌫: the last letter goes back. */
export const dropLast = (path: Path): number[] => path.slice(0, -1);
