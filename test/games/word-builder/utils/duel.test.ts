import type { SupabaseClient } from '@supabase/supabase-js';
import { createDuel, openDuel, startDuelTurn } from '../../../../src/games/word-builder/lib/duels';
import { inviteTools, duelColumns, duelIdFrom, duelInvite, duelPath, duelStage, duelUrl, otherPlayer, parseDuel, personName, waitingKey, winnerPerson } from '../../../../src/games/word-builder/utils/duel';
import type { DuelView } from '../../../../src/games/word-builder/types/duel';

const START_TURN = { session: 's', big_word: 'trouble', possible: 3, minutes: 3, min_length: 3, seconds_left: 180 };
const ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const RAW = {
  id: ID,
  status: 'ready',
  me: 'opponent',
  deadline: '2026-12-17T10:00:00Z',
  creator: { name: 'Ann_A', avatar: null },
  opponent: { name: null, avatar: 'u2/a.webp' },
  mine: { turn: 'ready' },
  theirs: { turn: 'done' },
  big_word: null,
  winner: null,
};

const view = (overrides: Partial<DuelView> = {}): DuelView => ({ ...(parseDuel(RAW) as DuelView), ...overrides });

describe('duels', () => {
  it('finds the duel in the address', () => {
    expect(duelIdFrom(`duel/${ID}`)).toBe(ID);
    expect(duelIdFrom(`duel/${ID.toUpperCase()}/`)).toBe(ID);
    expect(duelIdFrom('duel/nope')).toBeNull();
    expect(duelIdFrom('')).toBeNull();
    expect(duelIdFrom(undefined)).toBeNull();
    expect(duelPath(ID)).toBe(`/word-builder/duel/${ID}`);
    expect(duelUrl(ID, 'https://x.test/wb')).toBe(`https://x.test/wb/duel/${ID}`);
  });

  it('reads the database’s reply, and nothing broken', () => {
    expect(parseDuel(RAW)).toEqual({
      id: ID,
      status: 'ready',
      me: 'opponent',
      deadline: '2026-12-17T10:00:00Z',
      creator: { name: 'Ann_A', avatar: null, deleted: false, guest: false },
      opponent: { name: null, avatar: 'u2/a.webp', deleted: false, guest: false },
      mine: { turn: 'ready', score: null, words: [], longest: null },
      theirs: { turn: 'done', score: null, words: [], longest: null },
      bigWord: null,
      winner: null,
      invited: null,
      reserved: false,
      dailyLimit: null,
    });
    expect(parseDuel({ ...RAW, me: null, daily_limit: 10 })).toMatchObject({ dailyLimit: 10 });
    expect(parseDuel({ ...RAW, me: null, opponent: null, mine: null, theirs: { turn: 'x' }, winner: 'draw', big_word: 'trouble' })).toMatchObject({
      me: null,
      opponent: null,
      mine: null,
      theirs: null,
      winner: 'draw',
      bigWord: 'trouble',
    });
    expect(parseDuel({ ...RAW, mine: { turn: 'done', score: 4, words: ['rot', 1], longest: 3 } })?.mine).toEqual({ turn: 'done', score: 4, words: ['rot'], longest: 3 });
    expect(parseDuel({ ...RAW, status: 'later' })).toBeNull();
    expect(parseDuel(null)).toBeNull();
  });

  it('says what the lobby shows', () => {
    expect(duelStage(view({ status: 'done' }), true)).toBe('done');
    expect(duelStage(view({ me: null }), false)).toBe('signIn');
    expect(duelStage(view({ me: null }), true)).toBe('taken');
    expect(duelStage(view({ me: null, reserved: true }), true)).toBe('reserved');
    expect(duelStage(view({ me: null, reserved: true }), false)).toBe('signIn');
    expect(duelStage(view({ me: null, dailyLimit: 10 }), true)).toBe('limit');
    expect(duelStage(view({ me: null, status: 'expired' }), false)).toBe('expired');
    expect(duelStage(view({ mine: { turn: 'playing', score: null, words: [], longest: null }, status: 'expired' }), true)).toBe('resume');
    expect(duelStage(view({ status: 'expired' }), true)).toBe('expired');
    expect(duelStage(view(), true)).toBe('play');
    const played = { turn: 'done' as const, score: 3, words: [], longest: 4 };
    expect(duelStage(view({ mine: played }), true)).toBe('waitingTurn');
    expect(duelStage(view({ mine: played, opponent: null }), true)).toBe('waitingJoin');
    expect(otherPlayer(view())).toEqual({ name: 'Ann_A', avatar: null, deleted: false, guest: false });
    expect(otherPlayer(view({ me: 'creator' }))?.avatar).toBe('u2/a.webp');
  });

  it('writes the invitation without the word', () => {
    expect(duelInvite('Ann_A')).toBe('Ann_A challenges you to a Word Builder duel! 🧩');
    expect(duelInvite(null)).toBe('You are challenged to a Word Builder duel! 🧩');
  });

  it('calls the database functions, softly failing', async () => {
    const rpc = jest.fn(async (name: string) => ({
      data: ({ create_duel: ID, start_duel_turn: START_TURN } as Record<string, unknown>)[name] ?? RAW,
      error: null,
    }));
    const client = { rpc } as unknown as SupabaseClient;
    expect(await createDuel(client)).toEqual({ id: ID });
    expect(await openDuel(client, ID, true)).toMatchObject({ id: ID });
    expect(rpc).toHaveBeenLastCalledWith('join_duel', { p_duel: ID });
    await openDuel(client, ID, false);
    expect(rpc).toHaveBeenLastCalledWith('get_duel', { p_duel: ID });
    expect((await startDuelTurn(client, ID))?.bigWord).toBe('trouble');

    const empty = { rpc: async () => ({ data: null, error: null }) } as unknown as SupabaseClient;
    expect(await openDuel(empty, ID, false)).toBe('missing');
    expect(await createDuel(empty)).toBeNull();
    const failing = { rpc: () => Promise.reject(new Error('offline')) } as unknown as SupabaseClient;
    expect(await openDuel(failing, ID, true)).toBeNull();
    expect(await startDuelTurn(failing, ID)).toBeNull();
  });

  it('calls a player who deleted their account a deleted player', () => {
    const gone = parseDuel({ ...RAW, creator: { name: null, avatar: null, deleted: true } }) as DuelView;
    expect(gone.creator.deleted).toBe(true);
    expect(personName(gone.creator)).toBe('Deleted player');
    expect(personName(parseDuel(RAW)?.creator)).toBe('Ann_A');
    expect(personName(null)).toBe('A friend');
    expect(winnerPerson({ ...gone, winner: 'creator' })).toBe(gone.creator);
    expect(winnerPerson({ ...gone, winner: 'opponent' })).toBe(gone.opponent);
    expect(winnerPerson({ ...gone, winner: 'draw' })).toBeNull();
  });

  it('marks a guest by name, or calls them a guest', () => {
    const named = parseDuel({ ...RAW, opponent: { name: 'Olena', avatar: null, guest: true } }) as DuelView;
    expect(personName(named.opponent)).toBe('Olena (guest)');
    expect(personName({ name: null, avatar: null, deleted: false, guest: true })).toBe('Guest');
  });

  it('puts the viewer first in a result, whichever side they are', () => {
    const [mine, theirs] = duelColumns(view({ winner: 'them' }));
    expect(mine).toMatchObject({ who: 'me', person: { name: null, avatar: 'u2/a.webp' }, won: false });
    expect(theirs).toMatchObject({ who: 'them', person: { name: 'Ann_A' }, won: true });
    expect(duelColumns(view({ me: 'creator', winner: 'me' }))[0]).toMatchObject({ person: { name: 'Ann_A' }, won: true });
  });


  it('reads whom the creator invited, and which text waits for the other side', () => {
    const parsed = parseDuel({ ...RAW, me: 'creator', invited: { name: 'Olena_K', avatar: null }, reserved: true });
    expect(parsed).toMatchObject({ invited: { name: 'Olena_K', avatar: null, deleted: false }, reserved: true });
    expect(waitingKey('waitingJoin', null)).toBe('duel.waitingJoin');
    expect(waitingKey('waitingJoin', parsed?.invited ?? null)).toBe('duel.waitingInvited');
    expect(waitingKey('waitingTurn', parsed?.invited ?? null)).toBe('duel.waitingTurn');
  });

  it('shows the creator’s invite tools in full before playing, folded after, and not once someone is invited', () => {
    const open = view({ me: 'creator', status: 'open', opponent: null });
    const invited = { name: 'Olena_K', avatar: null, deleted: false, guest: false };
    expect(inviteTools(open, 'play')).toBe('open');
    expect(inviteTools({ ...open, invited }, 'play')).toBe('open');
    expect(inviteTools(open, 'waitingJoin')).toBe('folded');
    expect(inviteTools({ ...open, invited }, 'waitingJoin')).toBe('none');
    expect(inviteTools({ ...open, me: 'opponent' }, 'play')).toBe('none');
    expect(inviteTools({ ...open, status: 'ready' }, 'waitingTurn')).toBe('none');
  });
});
