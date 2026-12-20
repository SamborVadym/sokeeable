import { parseLaunch } from '../../../../src/games/word-builder/utils/launch';

describe('parseLaunch', () => {
  it('reads what the address asks to start, and only the choices the game offers', () => {
    expect(parseLaunch(new URLSearchParams('play=daily'))).toEqual({ kind: 'daily' });
    expect(parseLaunch(new URLSearchParams('play=duel'))).toEqual({ kind: 'duel' });
    expect(parseLaunch(new URLSearchParams('play=round&minutes=5&min=4'))).toEqual({ kind: 'round', rules: { minLength: 4, seconds: 300 } });
    expect(parseLaunch(new URLSearchParams('play=round&minutes=2&min=4'))).toBeNull();
    expect(parseLaunch(new URLSearchParams('play=round'))).toEqual({ kind: 'plain' });
    expect(parseLaunch(new URLSearchParams('play=round&minutes=3'))).toBeNull();
    expect(parseLaunch(new URLSearchParams('play=other'))).toBeNull();
    expect(parseLaunch(new URLSearchParams(''))).toBeNull();
  });
});
