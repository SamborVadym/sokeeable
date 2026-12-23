import type { ComponentType, LazyExoticComponent } from 'react';

/** Colour family of a game card. Each one has its classes in `src/utils/games.ts`. */
export type Accent = 'amber' | 'emerald' | 'violet' | 'rose' | 'sky' | 'fuchsia' | 'lime' | 'teal' | 'orange' | 'cyan' | 'indigo';

/** Every game's id, also its route and the key of its texts (`game.<id>.title`). */
export type GameId =
  | 'word-builder'
  | 'typing-speed-test'
  | 'grammar-quiz'
  | 'english-traps'
  | 'sentence-builder'
  | 'memory-match'
  | 'picture-match'
  | 'word-dice'
  | 'swipe-cards'
  | 'guess-the-word'
  | 'listen-and-type';

/** One game on the home page. Its texts are `game.<id>.title` and `game.<id>.description` in the locale files. */
export type Game = {
  id: GameId;
  /** The game's route inside Sokeeable. */
  path: string;
  /** Loads the game's code (`src/games/<id>/index.ts` has the game as its default export). Cards call it early, on hover or focus. */
  load: () => Promise<{ default: ComponentType }>;
  /** The game itself, loaded when its route opens. */
  component: LazyExoticComponent<ComponentType>;
  emoji: string;
  accent: Accent;
};
