import type { SupabaseClient } from '@supabase/supabase-js';
import { deleteDuel, deleteWaitingDuels, fetchMyDuels } from '../../src/lib/duelRecord';
import { GAMES } from '../../src/data/games';
import { DUEL_GAME_EMOJI, duelDeleteKind, listDuelDeleteKind, incomingDuels, duelAgainstKey, duelItemState, duelListPerson, duelRecordPath, duelResultKey, duelScores, pageCount, parseDuelRecord } from '../../src/utils/duelRecord';

const ITEM = { id: 'd1', game: 'word-builder' as const, at: '2026-12-16T10:00:00Z', opponent: { name: 'Ann_A', avatar: null, deleted: false }, invited: null, status: 'done', outcome: 'won', myTurn: 'done', mine: 3, theirs: 1, role: null, joinedAt: null };
const EMPTY = { won: 0, lost: 0, drawn: 0, your_move: 0, total: 0, items: [] };

describe('the duel record', () => {
  it('reads the database’s reply, leaving out broken duels', () => {
    const open = { ...ITEM, my_turn: 'done', id: 'd3', opponent: null, status: 'open', outcome: null, mine: null, theirs: null };
    expect(parseDuelRecord({ won: 1, lost: 0, drawn: 2, your_move: 1, total: 3, items: [ITEM, { id: 'd2' }, open] })).toEqual({
      won: 1,
      lost: 0,
      drawn: 2,
      yourMove: 1,
      total: 3,
      items: [
        { ...ITEM, myTurn: null, invited: null },
        { id: 'd3', game: 'word-builder', at: ITEM.at, opponent: null, invited: null, status: 'open', outcome: null, myTurn: 'done', mine: null, theirs: null, role: null, joinedAt: null },
      ],
    });
    expect(parseDuelRecord({ ...EMPTY, won: -1 })).toBeNull();
    expect(parseDuelRecord({ ...EMPTY, your_move: null })).toBeNull();
    expect(parseDuelRecord({ ...EMPTY, items: null })).toBeNull();
    expect(parseDuelRecord(null)).toBeNull();
    expect(duelRecordPath({ id: 'd1', game: 'word-builder' })).toBe('/word-builder/duel/d1');
    expect(duelRecordPath({ id: 'd2', game: 'memory-match' })).toBe('/memory-match?duel=d2');
    // Lists from before memory duels have no game.
    const { game: _game, ...old } = ITEM;
    expect(parseDuelRecord({ ...EMPTY, items: [old, { ...ITEM, game: 'memory-match' }] })?.items.map((item) => item.game)).toEqual(['word-builder', 'memory-match']);
  });

  it('writes a duel’s scores as words, or as times for Memory Match', () => {
    expect(duelScores({ game: 'word-builder', mine: 12, theirs: null }, 'en')).toEqual({ mine: '12', theirs: '0' });
    expect(duelScores({ game: 'memory-match', mine: 30560, theirs: null }, 'en')).toEqual({ mine: '30.5', theirs: '—' });
    expect(duelScores({ game: 'memory-match', mine: 30000, theirs: 41200 }, 'uk')).toEqual({ mine: '30,0', theirs: '41,2' });
    expect(duelResultKey('won', 'word-builder')).toBe('duels.wonScore');
    expect(duelResultKey('lost', 'memory-match')).toBe('duels.lostTime');
  });

  it('asks for one filtered page, and is null when it can’t be read', async () => {
    const rpc = jest.fn(async () => ({ data: EMPTY, error: null }));
    expect(await fetchMyDuels({ rpc } as unknown as SupabaseClient, { filter: 'waiting', limit: 20, offset: 40 })).toMatchObject({ total: 0, items: [] });
    expect(rpc).toHaveBeenCalledWith('my_duels', { p_filter: 'waiting', p_limit: 20, p_offset: 40 });
    const client = (reply: () => Promise<unknown>) => ({ rpc: reply }) as unknown as SupabaseClient;
    expect(await fetchMyDuels(client(async () => ({ data: null, error: { message: 'no' } })), { filter: 'all', limit: 5, offset: 0 })).toBeNull();
    expect(await fetchMyDuels(client(async () => Promise.reject(new Error('offline'))), { filter: 'all', limit: 5, offset: 0 })).toBeNull();
  });

  it('says what each duel needs, and counts the pages', () => {
    const item = (id: string, over: object) => ({ ...ITEM, id, outcome: null, ...over }) as Parameters<typeof duelItemState>[0];
    const items = [
      item('won', { outcome: 'won' }),
      item('join', { status: 'open', opponent: null, myTurn: 'done' }),
      item('turn', { status: 'ready', myTurn: 'done' }),
      item('mine', { status: 'ready', myTurn: 'ready' }),
      item('new', { status: 'open', opponent: null, myTurn: 'ready' }),
      item('old', { status: 'expired' }),
      item('unknown', { status: 'ready', myTurn: null }),
      item('invitedMe', { status: 'invited', myTurn: 'ready' }),
      item('waitInvited', { status: 'open', opponent: null, invited: { name: 'Olena_K', avatar: null, deleted: false }, myTurn: 'done' }),
    ];
    expect(items.map(duelItemState)).toEqual(['won', 'waitingJoin', 'waitingTurn', 'yourTurn', 'playFirst', 'expired', 'inProgress', 'invited', 'waitingInvited']);
    expect([0, 1, 20, 21, 45].map((total) => pageCount(total))).toEqual([1, 1, 1, 2, 3]);
  });

  it('reads the invitation fields and names the other side of an invited duel', () => {
    const raw = { ...ITEM, my_turn: 'ready', status: 'invited', outcome: null, invited: { name: 'Olena_K', avatar: 'u/a.webp' } };
    const parsed = parseDuelRecord({ ...EMPTY, total: 1, items: [raw] })?.items[0];
    expect(parsed).toMatchObject({ status: 'invited', invited: { name: 'Olena_K', avatar: 'u/a.webp', deleted: false } });
    const mine = { ...(parsed as NonNullable<typeof parsed>), opponent: null };
    expect(duelListPerson(mine)).toBe(mine.invited);
    expect(duelAgainstKey(mine)).toBe('duels.invitedAgainst');
    expect(duelAgainstKey({ ...mine, invited: null })).toBe('duels.noOpponent');
    expect(duelAgainstKey({ ...mine, opponent: ITEM.opponent })).toBe('duels.against');
  });

  it('reads who created a duel and when the other player joined', () => {
    const raw = { ...ITEM, my_turn: 'done', role: 'creator', joined_at: '2026-12-23T10:00:00Z' };
    expect(parseDuelRecord({ ...EMPTY, items: [raw, { ...raw, role: 'host', joined_at: 5 }] })?.items.map(({ role, joinedAt }) => [role, joinedAt])).toEqual([
      ['creator', '2026-12-23T10:00:00Z'],
      [null, null],
    ]);
  });

  it('picks the duels another player waits on: invitations and your turn', () => {
    const base = { ...ITEM, outcome: null, mine: null, theirs: null } as const;
    const invited = { ...base, id: 'i', status: 'invited', myTurn: 'ready' } as const;
    const yourTurn = { ...base, id: 'y', status: 'ready', myTurn: 'ready' } as const;
    const waiting = { ...base, id: 'w', status: 'ready', myTurn: 'done' } as const;
    const playFirst = { ...base, id: 'p', status: 'open', myTurn: 'ready' } as const;
    expect(incomingDuels([invited, waiting, yourTurn, playFirst, ITEM as never]).map((item) => item.id)).toEqual(['i', 'y']);
  });
});

describe('duel game emoji', () => {
  it('matches the games’ cards', () => {
    for (const [id, emoji] of Object.entries(DUEL_GAME_EMOJI)) expect(GAMES.find((game) => game.id === id)?.emoji).toBe(emoji);
  });
});

describe('deleting waiting duels', () => {
  it('says what deleting does, and only for a waiting duel of the player', () => {
    expect(duelDeleteKind('open', false, true)).toBe('mine');
    expect(duelDeleteKind('invited', false, true)).toBe('invited');
    expect(duelDeleteKind('ready', false, true)).toBe('joined');
    expect(duelDeleteKind('expired', false, true)).toBeNull();
    expect(duelDeleteKind('ready', true, true)).toBeNull();
    expect(duelDeleteKind('ready', false, false)).toBeNull();
    expect(listDuelDeleteKind(ITEM as never)).toBeNull();
    expect(listDuelDeleteKind({ ...ITEM, status: 'ready', outcome: null } as never)).toBe('joined');
  });

  it('calls the database, and reports a failure or a thrown error', async () => {
    const reply = (value: unknown) => ({ rpc: jest.fn(async () => value) }) as unknown as SupabaseClient;
    const broken = { rpc: jest.fn(async () => Promise.reject(new Error('offline'))) } as unknown as SupabaseClient;
    expect(await deleteDuel(reply({ data: 'hidden', error: null }), 'word-dice', 'd1')).toBe(true);
    expect(await deleteDuel(reply({ data: null, error: { message: 'no' } }), 'word-dice', 'd1')).toBe(false);
    expect(await deleteDuel(broken, 'word-dice', 'd1')).toBe(false);
    expect(await deleteWaitingDuels(reply({ data: 4, error: null }), 'all')).toBe(4);
    expect(await deleteWaitingDuels(reply({ data: 'four', error: null }), 'swipe-cards')).toBeNull();
    expect(await deleteWaitingDuels(reply({ data: null, error: { message: 'no' } }), 'all')).toBeNull();
    expect(await deleteWaitingDuels(broken, 'all')).toBeNull();
  });
});
