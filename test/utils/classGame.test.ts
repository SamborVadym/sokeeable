import type { ClassGame } from '../../src/types/classGame';
import { classGameDate, classGamePath, classIdFrom, classLink, classView, isLive, parseClassGame, parseClassGames, placeMedal, scoreText, showsSoloRound } from '../../src/utils/classGame';

const ID = '0f8b2c3d-1234-4abc-9def-0123456789ab';

const game = (over: Partial<ClassGame> = {}): ClassGame => ({
  id: ID,
  game: 'word-dice',
  status: 'lobby',
  me: null,
  teacher: null,
  createdAt: '2026-12-26T10:00:00Z',
  startedAt: null,
  startUntil: null,
  max: 30,
  count: 0,
  players: [],
  ...over,
});

describe('class game helpers', () => {
  it('reads only uuid-shaped ids', () => {
    expect(classIdFrom(ID.toUpperCase())).toBe(ID);
    expect(classIdFrom('nope')).toBeNull();
    expect(classIdFrom(null)).toBeNull();
  });

  it('makes the link on the game’s own page', () => {
    expect(classLink('https://x.dev/sokeeable/word-dice?duel=1#top', ID)).toBe(`https://x.dev/sokeeable/word-dice?class=${ID}`);
    expect(classGamePath({ id: ID, game: 'word-dice' })).toBe(`/word-dice?class=${ID}`);
  });

  it('reads a class game and leaves out what it can’t read', () => {
    expect(parseClassGame(null)).toBeNull();
    expect(parseClassGame({ id: ID, game: 'chess', status: 'lobby', created_at: 'x', players: [] })).toBeNull();
    expect(parseClassGame({ id: ID, game: 'word-dice', status: 'lobby', created_at: 'x', players: [{ turn: 'sleeping' }] })).toBeNull();
    expect(parseClassGame({ id: ID, game: 'word-dice', status: 'lobby', created_at: 'x', players: [{ turn: 'ready' }], teacher: 'nobody' })).toMatchObject({
      teacher: null,
      max: 30,
      count: 1,
      players: [{ name: null, guest: false, me: false, score: null }],
    });
    expect(parseClassGames('x')).toBeNull();
    expect(parseClassGames([{ id: ID, game: 'word-dice', role: 'teacher', status: 'done', created_at: 'x', count: 3, winner: 'Olena', place: null }, { id: ID }, 7])).toEqual([
      { id: ID, game: 'word-dice', role: 'teacher', status: 'done', createdAt: 'x', count: 3, winner: 'Olena', place: null },
    ]);
    expect(parseClassGames([{ id: ID, game: 'word-dice', role: 'player', status: 'lobby', created_at: 'x' }])).toEqual([
      { id: ID, game: 'word-dice', role: 'player', status: 'lobby', createdAt: 'x', count: 0, winner: null, place: null },
    ]);
  });

  it('knows when to read the class again', () => {
    expect(isLive(null)).toBe(false);
    expect(isLive(game({ status: 'playing' }))).toBe(true);
    expect(isLive(game({ status: 'done' }))).toBe(false);
  });

  it('picks what the panel shows', () => {
    expect(classView(game(), true, 0)).toBe('closed');
    expect(classView(game(), false, 0)).toBe('joinAsGuest');
    expect(classView(game({ me: 'teacher' }), true, 0)).toBe('teacherLobby');
    expect(classView(game({ me: 'teacher', status: 'playing' }), true, 0)).toBe('teacherPlaying');
  });

  it('gives medals to the top three only', () => {
    expect([1, 2, 3, 4, null].map(placeMedal)).toEqual(['🥇', '🥈', '🥉', null, null]);
  });

  it('writes the day in the interface language', () => {
    expect(classGameDate('2026-12-26T10:00:00Z', 'en')).toContain('2026');
  });
});

describe('scoreText', () => {
  it('shows a score as the game writes it, or a dash', () => {
    expect(scoreText(null)).toBe('–');
    expect(scoreText(7)).toBe('7');
    expect(scoreText(25000, (ms) => `${ms / 1000} s`)).toBe('25 s');
  });
});

describe('showsSoloRound', () => {
  it('offers a round of the game to students and visitors, never to the teacher', () => {
    expect(showsSoloRound({ me: 'teacher' })).toBe(false);
    expect(showsSoloRound({ me: 'player' })).toBe(true);
    expect(showsSoloRound({ me: null })).toBe(true);
    expect(showsSoloRound(null)).toBe(true);
  });
});
