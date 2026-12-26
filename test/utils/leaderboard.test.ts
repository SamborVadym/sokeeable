import { boardPlayLink, isPointsBoard, parseBoard, parseDailyBoard, scoreToPass } from '../../src/utils/leaderboard';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchBoard } from '../../src/lib/leaderboard';

const QUERY = { game: 'typing-test', period: 'all', a: 60, b: 3 } as const;

describe('leaderboard replies', () => {
  it('reads a board, leaving out broken rows', () => {
    expect(
      parseBoard({
        total: '2',
        top: [{ place: 1, name: '', avatar: 'a.webp', score: '61.5', me: true }, { place: 'x' }, null],
        me: { place: 1, score: 61.5, above: null, change: null },
      }),
    ).toEqual({
      total: 2,
      top: [{ place: 1, name: null, avatar: 'a.webp', score: 61.5, me: true }],
      me: { place: 1, score: 61.5, above: null, change: null },
    });
    expect(parseBoard({ total: 1, top: [], me: { place: null } })?.me).toBeNull();
    expect(parseBoard({ total: null, top: [] })).toBeNull();
    expect(parseBoard({ total: 1 })).toBeNull();
    expect(parseBoard('x')).toBeNull();
  });

  it('says how much more passes the next player (a tie keeps the earlier one ahead)', () => {
    expect(scoreToPass('word-builder', { place: 3, score: 8, above: 9, change: null })).toBe(2);
    expect(scoreToPass('typing-test', { place: 3, score: 60.2, above: 61.5, change: null })).toBe(1.4);
    expect(scoreToPass('typing-test', { place: 1, score: 70, above: null, change: null })).toBeNull();
    expect(scoreToPass('english-traps', { place: 2, score: 12, above: 12, change: null })).toBe(1);
    // Memory Match: lower is better, so 0.1 s under the player above.
    expect(scoreToPass('memory-match', { place: 2, score: 33.4, above: 30.1, change: null })).toBe(3.4);
    expect(boardPlayLink({ game: 'english-traps', a: 0, b: 0 })).toBe('/english-traps?play=round');
  });
});

describe('fetchBoard', () => {
  it('is null when the database refuses or the call throws', async () => {
    const refusing = { rpc: async () => ({ data: null, error: { message: 'no' } }) };
    expect(await fetchBoard(refusing as unknown as SupabaseClient, QUERY)).toBeNull();
    const throwing = { rpc: () => Promise.reject(new Error('offline')) };
    expect(await fetchBoard(throwing as unknown as SupabaseClient, QUERY)).toBeNull();
  });
});

describe('parseDailyBoard', () => {
  it('reads the day and the challenge number, and nothing broken', () => {
    const board = { total: 0, top: [], me: null };
    expect(parseDailyBoard({ ...board, day: '2026-12-16', number: 1 })).toEqual({ ...board, day: '2026-12-16', number: 1 });
    expect(parseDailyBoard({ ...board, day: '2026-12-16' })).toBeNull();
    expect(parseDailyBoard(board)).toBeNull();
    expect(parseDailyBoard(null)).toBeNull();
  });
});

describe('boardPlayLink', () => {
  it('opens the game set up by the board’s filters', () => {
    expect(boardPlayLink({ game: 'word-builder', a: 5, b: 4 })).toBe('/word-builder?play=round&minutes=5&min=4');
    expect(boardPlayLink({ game: 'typing-test', a: 30, b: 3 })).toBe('/typing-speed-test?seconds=30&play=round');
    expect(boardPlayLink({ game: 'irregular-verbs', a: 0, b: 0 })).toBe('/irregular-verbs?play=round');
  });
});

describe('isPointsBoard', () => {
  it('is true only for the boards that add up a game’s points', () => {
    expect(['guess-the-word', 'listen-and-type', 'phrasal-verbs', 'irregular-verbs', 'word-groups'].every((game) => isPointsBoard(game as 'word-groups'))).toBe(true);
    expect(isPointsBoard('word-dice')).toBe(false);
  });
});
