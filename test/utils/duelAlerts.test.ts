import type { DuelRecordItem } from '../../src/types/duelRecord';
import { addSeen, duelAlertKey, duelAlertKind, duelAlertList, firstSeen, loadSeenAlerts, saveSeenAlerts, unseenAlerts } from '../../src/utils/duelAlerts';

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
      finished: [item('c', { status: 'done', outcome: 'lost' })],
    });
    expect(list.map(({ key }) => key)).toEqual(['word-dice:a:invited', 'word-dice:c:finished']);
    expect(unseenAlerts(list, ['word-dice:a:invited']).map(({ key }) => key)).toEqual(['word-dice:c:finished']);
  });

  it('counts only decided duels as seen on a tab’s first check', () => {
    expect(firstSeen({ userId: 'u', incoming: [item('a', { status: 'invited' })], finished: [item('c', { status: 'done', outcome: 'draw' })] })).toEqual([
      'word-dice:c:finished',
    ]);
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
});
