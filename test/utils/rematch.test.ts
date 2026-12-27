import { creatorNameOf, rematchable, rematchIdFrom, startedRematchFrom } from '../../src/utils/rematch';

describe('rematch', () => {
  it('reads the rematch id', () => {
    expect(rematchIdFrom('d-2')).toBe('d-2');
    expect(rematchIdFrom(' ')).toBeNull();
    expect(rematchIdFrom(null)).toBeNull();
  });

  it('reads what starting a rematch gave', () => {
    expect(startedRematchFrom('d-2', null)).toEqual({ id: 'd-2' });
    expect(startedRematchFrom(null, null)).toBeNull();
    expect(startedRematchFrom(null, { message: 'daily duel limit', details: '10' })).toEqual({ limit: 10 });
    expect(startedRematchFrom(null, { message: 'opponent duel limit', details: '10' })).toEqual({ theirLimit: 10 });
    expect(startedRematchFrom(null, { message: 'opponent duel limit', details: null })).toBeNull();
    expect(startedRematchFrom(null, { message: 'not your duel', details: '10' })).toBeNull();
  });

  it('knows when a duel can have a rematch and whose name to show', () => {
    const duel = { id: 'd', status: 'done', me: 'creator', creator: { name: 'Olena', deleted: false }, opponent: { name: 'Petro', deleted: false } } as const;
    expect(rematchable(duel)).toBe(true);
    expect(rematchable({ ...duel, status: 'expired' })).toBe(true);
    expect(rematchable({ ...duel, status: 'ready' })).toBe(false);
    expect(rematchable({ ...duel, opponent: null })).toBe(false);
    expect(rematchable(null)).toBe(false);
    expect(creatorNameOf(duel)).toBe('Olena');
    expect(creatorNameOf({ ...duel, creator: null })).toBeNull();
    expect(creatorNameOf(null)).toBeNull();
  });
});
