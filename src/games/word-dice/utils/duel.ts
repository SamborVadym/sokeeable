import type { DuelSide, DiceDuel } from '../types/dice';

/** The link of a duel: this page's address with `?duel=<id>` (the game's route, wherever the site is served). */
export const duelLink = (pageHref: string, id: string): string => {
  const url = new URL(pageHref);
  url.search = `?duel=${encodeURIComponent(id)}`;
  url.hash = '';
  return url.toString();
};

/** A duel id from the page's query: only something shaped like a uuid, so a broken link never reaches the server. */
export const duelIdFrom = (value: string | null): string | null =>
  value !== null && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value.toLowerCase() : null;

/** Whose names and sides to show: the viewer's own first for a player, the creator first for a visitor. */
export const duelSides = (duel: DiceDuel): { left: DuelSide | null; right: DuelSide | null } => {
  if (duel.me) return { left: duel.mine, right: duel.theirs };
  return { left: duel.sides?.[0] ?? null, right: duel.sides?.[1] ?? null };
};

/** Which text the result headline shows. */
export const winnerKey = (duel: DiceDuel): 'duel.won' | 'duel.lost' | 'duel.draw' | 'duel.creatorWon' | 'duel.opponentWon' | null => {
  switch (duel.winner) {
    case 'me':
      return 'duel.won';
    case 'them':
      return 'duel.lost';
    case 'draw':
      return 'duel.draw';
    case 'creator':
      return 'duel.creatorWon';
    case 'opponent':
      return 'duel.opponentWon';
    default:
      return null;
  }
};
