import type { DuelRecordItem } from '../../src/types/duelRecord';
import { acceptedDuels, addSeen, duelAlertKey, duelAlertKind, duelAlertList, firstSeen, loadSeenAlerts, needsFinishedRead, saveSeenAlerts, unseenAlerts } from '../../src/utils/duelAlerts';

const item = (id: string, values: Partial<DuelRecordItem> = {}): DuelRecordItem => ({
  id,
  game: 'word-dice',
  at: '2026-12-16T10:00:00Z',
  opponent: { name: 'Ann', avatar: null, deleted: false },
  status: 'ready',
  invited: null,
  outcome: null,
  myTurn: 'ready',
  mine: null,
  theirs: null,
  role: null,
  joinedAt: null,
  ...values,
});

describe('duel alerts', () => {
  it('says why a duel wants the player', () => {
    expect(duelAlertKind(item('a', { status: 'invited' }))).toBe('invited');
    expect(duelAlertKind(item('b'))).toBe('yourTurn');
    expect(duelAlertKind(item('c', { status: 'done', outcome: 'won', myTurn: 'done' }))).toBe('finished');
    expect(duelAlertKind(item('d', { myTurn: 'done' }))).toBeNull();
    expect(duelAlertKind(item('e', { status: 'open' }))).toBeNull();
  });

  it('keys an alert by game, duel and reason, and lists waiting duels first', () => {
    expect(duelAlertKey({ game: 'word-dice', id: 'x' }, 'invited')).toBe('word-dice:x:invited');
    const list = duelAlertList({
      userId: 'u',
      incoming: [item('a', { status: 'invited' }), item('n', { myTurn: 'done' })],
      accepted: [item('j', { myTurn: 'done', role: 'creator', joinedAt: '2026-12-23T10:00:00Z' })],
      finished: [item('c', { status: 'done', outcome: 'lost' })],
    });
    expect(list.map(({ key }) => key)).toEqual(['word-dice:a:invited', 'word-dice:j:accepted', 'word-dice:c:finished']);
    expect(unseenAlerts(list, ['word-dice:a:invited']).map(({ key }) => key)).toEqual(['word-dice:j:accepted', 'word-dice:c:finished']);
  });

  it('counts decided duels and duels accepted over a day ago as seen on a tab’s first check', () => {
    const accepted = (id: string, joinedAt: string) => item(id, { myTurn: 'done', role: 'creator', joinedAt });
    const now = Date.parse('2026-12-23T12:00:00Z');
    expect(
      firstSeen(
        {
          userId: 'u',
          incoming: [item('a', { status: 'invited' })],
          accepted: [accepted('new', '2026-12-23T09:00:00Z'), accepted('old', '2026-12-21T09:00:00Z')],
          finished: [item('c', { status: 'done', outcome: 'draw' })],
        },
        now,
      ),
    ).toEqual(['word-dice:old:accepted', 'word-dice:c:finished']);
  });

  it('tells the creator their duel was accepted only while the other player has their turn', () => {
    const own = { myTurn: 'done' as const, role: 'creator' as const, joinedAt: '2026-12-23T10:00:00Z' };
    expect(duelAlertKind(item('a', own))).toBe('accepted');
    // The creator hasn't played yet: it is their turn.
    expect(duelAlertKind(item('b', { ...own, myTurn: 'ready' }))).toBe('yourTurn');
    // A duel the player joined, or one nobody has joined.
    expect(duelAlertKind(item('c', { ...own, role: 'opponent' }))).toBeNull();
    expect(duelAlertKind(item('d', { ...own, joinedAt: null }))).toBeNull();
    expect(acceptedDuels([item('a', own), item('c', { ...own, role: 'opponent' })]).map(({ id }) => id)).toEqual(['a']);
  });

  it('remembers each key once, newest last, at most 200', () => {
    expect(addSeen(['a', 'b'], ['a', 'c'])).toEqual(['b', 'a', 'c']);
    const many = Array.from({ length: 200 }, (_, i) => `k${i}`);
    expect(addSeen(many, ['new'])).toHaveLength(200);
    expect(addSeen(many, ['new']).at(-1)).toBe('new');
  });

  it('keeps what was shown in the tab, for that account only', () => {
    expect(loadSeenAlerts('u')).toBeNull();
    saveSeenAlerts({ userId: 'u', keys: ['a'] });
    expect(sessionStorage.getItem('sokeeable:duel-alerts')).toBe('{"userId":"u","keys":["a"]}');
    expect(loadSeenAlerts('u')).toEqual(['a']);
    expect(loadSeenAlerts('other')).toBeNull();
    sessionStorage.setItem('sokeeable:duel-alerts', '{"userId":"u","keys":[1]}');
    expect(loadSeenAlerts('u')).toBeNull();
    sessionStorage.setItem('sokeeable:duel-alerts', 'not json');
    expect(loadSeenAlerts('u')).toBeNull();
    sessionStorage.setItem('sokeeable:duel-alerts', '5');
    expect(loadSeenAlerts('u')).toBeNull();
  });

  it('carries on when storage is blocked', () => {
    const blocked = { getItem: () => null, setItem: () => { throw new Error('full'); }, removeItem: () => undefined } as unknown as Storage;
    expect(() => saveSeenAlerts({ userId: 'u', keys: [] }, blocked)).not.toThrow();
  });

  it('reads the decided duels only when a duel waited, on the first check and after a round', () => {
    expect(needsFinishedRead(null, 0, false)).toBe(true);
    expect(needsFinishedRead(0, 0, false)).toBe(false);
    expect(needsFinishedRead(1, 0, false)).toBe(true);
    expect(needsFinishedRead(0, 2, false)).toBe(true);
    expect(needsFinishedRead(0, 0, true)).toBe(true);
  });
});
