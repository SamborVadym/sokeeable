import type { GameEntry } from '../data/games';
import { GameCard } from './GameCard';

type Props = { games: readonly GameEntry[] };

/** A grid of game cards, the same on the home page and the Games page. */
export const GameList = ({ games }: Props) => (
  <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
    {games.map((game) => (
      <li key={game.id}>
        <GameCard game={game} />
      </li>
    ))}
  </ul>
);
