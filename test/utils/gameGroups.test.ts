import { GAME_GROUPS } from '../../src/data/gameGroups';
import { GAMES } from '../../src/data/games';
import { gameFilters, gameSections } from '../../src/utils/gameGroups';

const ids = (sections: ReturnType<typeof gameSections<{ id: (typeof GAMES)[number]['id'] }>>) =>
  sections.map(({ id, games }) => [id, games.map((game) => game.id)]);

describe('the Games page shelves', () => {
  it('hold every game exactly once', () => {
    const shelved = GAME_GROUPS.flatMap(({ games }) => games);
    expect([...shelved].sort()).toEqual(GAMES.map(({ id }) => id).sort());
  });

  it('offer the Pinned chip only when a game is pinned', () => {
    expect(gameFilters([])).toEqual(['all', 'words', 'grammar', 'typing', 'kids']);
    expect(gameFilters(['word-dice'])).toEqual(['all', 'pinned', 'words', 'grammar', 'typing', 'kids']);
  });

  it('show the pinned games first and never a game twice', () => {
    expect(ids(gameSections(GAMES, ['picture-match', 'grammar-quiz'], 'all'))).toEqual([
      ['pinned', ['picture-match', 'grammar-quiz']],
      ['words', ['word-builder', 'word-dice', 'guess-the-word', 'memory-match', 'swipe-cards', 'word-groups']],
      ['grammar', ['tense-detective', 'verb-shuffle', 'english-traps', 'sentence-builder', 'phrasal-verbs', 'irregular-verbs', 'my-mistakes']],
      ['typing', ['typing-speed-test', 'listen-and-type']],
    ]);
  });

  it('show one shelf whole, pinned games included, or only the pinned ones', () => {
    expect(ids(gameSections(GAMES, ['grammar-quiz'], 'grammar'))).toEqual([['grammar', ['tense-detective', 'verb-shuffle', 'grammar-quiz', 'english-traps', 'sentence-builder', 'phrasal-verbs', 'irregular-verbs', 'my-mistakes']]]);
    expect(ids(gameSections(GAMES, ['grammar-quiz'], 'pinned'))).toEqual([['pinned', ['grammar-quiz']]]);
    expect(gameSections(GAMES, [], 'pinned')).toEqual([]);
  });
});
