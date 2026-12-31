import type { ComponentType, LazyExoticComponent } from 'react';

/** Colour family of a game card. Each one has its classes in `src/utils/games.ts`. */
export type Accent = 'amber' | 'emerald' | 'violet' | 'rose' | 'sky' | 'fuchsia' | 'lime' | 'teal' | 'orange' | 'cyan' | 'indigo' | 'blue' | 'pink' | 'purple' | 'green' | 'red' | 'yellow';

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
  | 'listen-and-type'
  | 'phrasal-verbs'
  | 'irregular-verbs'
  | 'word-groups'
  | 'tense-detective'
  | 'verb-shuffle'
  | 'my-mistakes';

/** One game on the home page. Its texts are `game.<id>.title` and `game.<id>.description` (one short line for its card) in the locale files. */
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

/** How a game looks on its own page: the card's icon and colour, carried into the game's title and start screen. */
export type GameLook = Pick<Game, 'emoji' | 'accent'>;

/** A shelf of the Games page (Words, Grammar, …); its title is `games.group.<id>`. */
export type GameGroupId = 'words' | 'grammar' | 'typing' | 'kids';

/** What the Games page shows: every game, the pinned ones, or one group. */
export type GameFilter = 'all' | 'pinned' | GameGroupId;

/** One block of the Games page: its title is `games.group.<id>`. */
export type GameSection<T> = { id: 'pinned' | GameGroupId; games: T[] };
