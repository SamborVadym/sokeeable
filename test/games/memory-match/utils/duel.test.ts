import type { DuelSide, MemoryDuel } from '../../../../src/games/memory-match/types/memory';
import { duelIdFrom, duelLink, duelSides, winnerKey } from '../../../../src/games/memory-match/utils/duel';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';
const side = (ms: number): DuelSide => ({ turn: 'done', finished: true, ms, wrong: 1 });
const duel = (overrides: Partial<MemoryDuel>): MemoryDuel => ({
  id: ID, lang: 'uk', status: 'done', me: null, creator: null, opponent: null, mine: null, theirs: null, sides: null, winner: null, dailyLimit: null, ...overrides,
});

describe('duel links', () => {
  it('puts the duel in the page address', () => {
    expect(duelLink('https://example.org/sokeeable/memory-match?x=1#top', ID)).toBe(`https://example.org/sokeeable/memory-match?duel=${ID}`);
  });

  it('reads only a uuid', () => {
    expect(duelIdFrom(ID.toUpperCase())).toBe(ID);
    expect(duelIdFrom('nope')).toBeNull();
    expect(duelIdFrom(null)).toBeNull();
  });
});

describe('duel sides and winner', () => {
  it('puts a player first, and the creator first for a visitor', () => {
    expect(duelSides(duel({ me: 'opponent', mine: side(1), theirs: side(2) }))).toEqual({ left: side(1), right: side(2) });
    expect(duelSides(duel({ sides: [side(3), side(4)] }))).toEqual({ left: side(3), right: side(4) });
    expect(duelSides(duel({}))).toEqual({ left: null, right: null });
  });

  it('names the winner', () => {
    expect(winnerKey(duel({ winner: 'me' }))).toBe('duel.won');
    expect(winnerKey(duel({ winner: 'them' }))).toBe('duel.lost');
    expect(winnerKey(duel({ winner: 'draw' }))).toBe('duel.draw');
    expect(winnerKey(duel({ winner: 'creator' }))).toBe('duel.creatorWon');
    expect(winnerKey(duel({ winner: 'opponent' }))).toBe('duel.opponentWon');
    expect(winnerKey(duel({}))).toBeNull();
  });
});
