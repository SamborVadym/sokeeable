import { dropLast, pickTile, typeLetter } from '../../../../src/games/word-dice/utils/selection';

const TILES = ['c', 'a', 't', 's', 'qu', 'i', 'e', 'a', 'r', 'n', 'o', 'd', 'l', 'p', 'm', 'b'];

describe('picking tiles', () => {
  it('adds a free tile, takes the last one back, and ignores another picked one', () => {
    expect(pickTile(TILES, [], 0)).toEqual([0]);
    expect(pickTile(TILES, [0, 1], 1)).toEqual([0]);
    expect(pickTile(TILES, [0, 1], 0)).toEqual([0, 1]);
    expect(pickTile(TILES, [0], 99)).toEqual([0]);
  });

  it('stops at 10 letters (the Qu tile is two)', () => {
    const ten = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10];
    expect(pickTile(TILES, ten.slice(0, 9), 10)).toEqual(ten);
    expect(pickTile(TILES, ten, 11)).toEqual(ten);
    expect(pickTile(TILES, ten.slice(0, 9), 4)).toEqual(ten.slice(0, 9));
    expect(pickTile(TILES, ten.slice(0, 8), 4)).toEqual([...ten.slice(0, 8), 4]);
  });

  it('types letters onto free tiles; the u after Qu is part of it', () => {
    expect(typeLetter(TILES, [], 'q')).toEqual([4]);
    expect(typeLetter(TILES, [4], 'u')).toEqual([4]);
    expect(typeLetter(TILES, [4], 'i')).toEqual([4, 5]);
    expect(typeLetter(TILES, [], 'u')).toEqual([]);
    expect(typeLetter(TILES, [], 'z')).toEqual([]);
  });

  it('drops the last letter', () => {
    expect(dropLast([3, 4])).toEqual([3]);
    expect(dropLast([])).toEqual([]);
  });
});
