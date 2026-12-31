import type { GameGroupId, GameId } from '../types/game';

/** The Games page's shelves, in order. Every game is on exactly one (a test checks it); a new game adds its id here. */
export const GAME_GROUPS: readonly { id: GameGroupId; games: readonly GameId[] }[] = [
  { id: 'words', games: ['word-builder', 'word-dice', 'guess-the-word', 'memory-match', 'swipe-cards', 'word-groups'] },
  { id: 'grammar', games: ['tense-detective', 'verb-shuffle', 'grammar-quiz', 'english-traps', 'sentence-builder', 'phrasal-verbs', 'irregular-verbs', 'my-mistakes'] },
  { id: 'typing', games: ['typing-speed-test', 'listen-and-type'] },
  { id: 'kids', games: ['picture-match'] },
];
