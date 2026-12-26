import type { SwipeDuel } from '../../../../src/games/swipe-cards/types/swipe';
import { duelIdFrom, duelLink, duelSides, winnerKey } from '../../../../src/games/swipe-cards/utils/duel';

const side = (score: number) => ({ turn: 'done' as const, score, wrong: 0 });
const duel: SwipeDuel = { id: 'd', status: 'done', me: null, creator: null, opponent: null, mine: null, theirs: null, sides: [side(1), side(2)], winner: 'opponent', dailyLimit: null };

describe('swipe duels', () => {
  it('makes a link to the duel on this page', () => {
    expect(duelLink('https://example.com/sokeeable/swipe-cards?x=1#top', 'abc')).toBe('https://example.com/sokeeable/swipe-cards?duel=abc');
  });

  it('accepts only ids shaped like a uuid', () => {
    expect(duelIdFrom('0F8B2C3D-1234-4ABC-9DEF-0123456789AB')).toBe('0f8b2c3d-1234-4abc-9def-0123456789ab');
    expect(duelIdFrom('nope')).toBeNull();
    expect(duelIdFrom(null)).toBeNull();
  });

  it('shows the viewer’s side first, and the creator first to a visitor', () => {
    expect(duelSides(duel)).toEqual({ left: side(1), right: side(2) });
    expect(duelSides({ ...duel, sides: null })).toEqual({ left: null, right: null });
    expect(duelSides({ ...duel, me: 'opponent', mine: side(2), theirs: side(1) })).toEqual({ left: side(2), right: side(1) });
  });

  it('names the winner', () => {
    expect(winnerKey({ ...duel, winner: 'me' })).toBe('duel.won');
    expect(winnerKey({ ...duel, winner: 'them' })).toBe('duel.lost');
    expect(winnerKey({ ...duel, winner: 'draw' })).toBe('duel.draw');
    expect(winnerKey({ ...duel, winner: 'creator' })).toBe('duel.creatorWon');
    expect(winnerKey(duel)).toBe('duel.opponentWon');
    expect(winnerKey({ ...duel, winner: null })).toBeNull();
  });
});
