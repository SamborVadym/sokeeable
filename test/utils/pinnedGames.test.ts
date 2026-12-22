import { homeGames, isPinnedGames, loadPinnedGames, pinnedFirst, savePinnedGames, togglePinned } from '../../src/utils/pinnedGames';
import type { GameId } from '../../src/types/game';

const games = (ids: GameId[]) => ids.map((id) => ({ id }));
const all = games(['word-builder', 'typing-speed-test', 'grammar-quiz', 'english-traps', 'word-dice']);

describe('pinned games', () => {
  it('accepts only known ids, each once, in the registry order', () => {
    expect(isPinnedGames([])).toBe(true);
    expect(isPinnedGames(['word-builder', 'word-dice'])).toBe(true);
    expect(isPinnedGames(['word-dice', 'word-builder'])).toBe(false);
    expect(isPinnedGames(['word-dice', 'word-dice'])).toBe(false);
    expect(isPinnedGames(['chess'])).toBe(false);
    expect(isPinnedGames('word-dice')).toBe(false);
    expect(isPinnedGames(null)).toBe(false);
  });

  it('pins and unpins, keeping the registry order', () => {
    expect(togglePinned(['word-dice'], 'word-builder')).toEqual(['word-builder', 'word-dice']);
    expect(togglePinned(['word-builder', 'word-dice'], 'word-builder')).toEqual(['word-dice']);
  });

  it('puts pinned games first and fills the home page up to three', () => {
    expect(pinnedFirst(all, ['word-dice']).map(({ id }) => id)).toEqual(['word-dice', 'word-builder', 'typing-speed-test', 'grammar-quiz', 'english-traps']);
    expect(homeGames(all, []).map(({ id }) => id)).toEqual(['word-builder', 'typing-speed-test', 'grammar-quiz']);
    expect(homeGames(all, ['english-traps']).map(({ id }) => id)).toEqual(['english-traps', 'word-builder', 'typing-speed-test']);
    expect(homeGames(all, ['typing-speed-test', 'grammar-quiz', 'english-traps', 'word-dice'])).toHaveLength(4);
  });

  it('keeps the pins in sessionStorage and ignores anything unusable', () => {
    expect(loadPinnedGames()).toEqual([]);
    savePinnedGames(['word-dice']);
    expect(loadPinnedGames()).toEqual(['word-dice']);
    sessionStorage.setItem('sokeeable:pinned-games', '["chess"]');
    expect(loadPinnedGames()).toEqual([]);
    sessionStorage.setItem('sokeeable:pinned-games', '{oops');
    expect(loadPinnedGames()).toEqual([]);
  });

  it('copes with blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => undefined,
    } as unknown as Storage;
    expect(loadPinnedGames(blocked)).toEqual([]);
    expect(() => savePinnedGames(['word-dice'], blocked)).not.toThrow();
  });
});
