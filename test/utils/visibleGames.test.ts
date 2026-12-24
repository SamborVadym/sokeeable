import { visibleGames } from '../../src/utils/visibleGames';

const GAMES = [{ id: 'word-builder' }, { id: 'my-mistakes' }] as const;

describe('visibleGames', () => {
  it('hides My mistakes without mistakes, or when the count is not known', () => {
    expect(visibleGames(GAMES, null).map(({ id }) => id)).toEqual(['word-builder']);
    expect(visibleGames(GAMES, 0).map(({ id }) => id)).toEqual(['word-builder']);
    expect(visibleGames(GAMES, 2).map(({ id }) => id)).toEqual(['word-builder', 'my-mistakes']);
  });
});
