import { tileShift } from '../../../../src/games/word-groups/utils/flip';

describe('tileShift', () => {
  it('gives the step back to where a tile was, in whole pixels', () => {
    expect(tileShift({ left: 10, top: 120 }, { left: 210.4, top: 20 })).toEqual({ x: -200, y: 100 });
  });

  it('gives nothing for a tile that did not move or was not there before', () => {
    expect(tileShift({ left: 5, top: 5 }, { left: 5.2, top: 4.9 })).toBeNull();
    expect(tileShift(undefined, { left: 5, top: 5 })).toBeNull();
  });
});
