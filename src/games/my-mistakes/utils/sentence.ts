/** `['she', 'lives', 'here']` and `.` → `She lives here.` (as Sentence Builder shows a sentence). */
export const sentenceText = (words: readonly string[], ending: string): string => {
  const line = words.join(' ');
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}${ending}`;
};

/** The tiles not in the sentence yet, by their index, in the order they are shown. */
export const poolTiles = (tiles: readonly string[], placed: readonly number[]): number[] =>
  tiles.map((_, index) => index).filter((index) => !placed.includes(index));
