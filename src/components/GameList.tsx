import type { GameEntry } from '../data/games';
import { GameCard } from './GameCard';

type Props = {
  games: readonly GameEntry[];
  /** One short row per game on a phone, tiles from 640px (the home page and the Games page); otherwise always tiles. */
  rowsOnPhone?: boolean;
};

/** A grid of game cards: on the home page and on each shelf of the Games page. */
export const GameList = ({ games, rowsOnPhone = false }: Props) => (
  <ul className={`grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 ${rowsOnPhone ? '' : 'grid-cols-2'}`}>
    {games.map((game) => (
      <li key={game.id}>
        <GameCard game={game} rowOnPhone={rowsOnPhone} />
      </li>
    ))}
  </ul>
);
