/** Which tiles of the big word the spelled word uses: each letter of the word takes the first free tile with it. */
export const usedTiles = (big: string, word: string): boolean[] => {
  const used = big.split('').map(() => false);
  for (const letter of word) {
    const index = big.split('').findIndex((tile, i) => tile === letter && !used[i]);
    if (index >= 0) used[index] = true;
  }
  return used;
};
