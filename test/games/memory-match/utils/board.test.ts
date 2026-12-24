import { FALLBACK_PAIRS } from '../../../../src/games/memory-match/data/fallbackPairs';
import type { FlipReply, MemoryState } from '../../../../src/games/memory-match/types/memory';
import {
  canFlip,
  openWords,
  CARDS,
  elapsedMs,
  formatSeconds,
  initialMemoryState,
  localFace,
  localFlip,
  makeLocalBoard,
  openSameLanguage,
  PAIRS,
  pairsFound,
  reduceMemory,
  sameLanguage,
  shuffle,
} from '../../../../src/games/memory-match/utils/board';

const face = { text: 'cat', lang: 'en' } as const;
const reply = (overrides: Partial<FlipReply>): FlipReply => ({ card: 0, face, pair: false, match: false, done: false, finish: null, ...overrides });
const playing = (): MemoryState => reduceMemory(initialMemoryState, { type: 'loaded', found: [], now: 1000 });

describe('shuffle', () => {
  it('keeps every item and leaves the original alone', () => {
    const items = [1, 2, 3, 4, 5];
    const mixed = shuffle(items, () => 0);
    expect([...mixed].sort()).toEqual(items);
    expect(mixed).not.toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('a browser board', () => {
  const board = makeLocalBoard(FALLBACK_PAIRS, 'uk', () => 0.5);

  it('has 8 pairs and every card once', () => {
    expect(board.pairs).toHaveLength(PAIRS);
    expect([...board.layout].sort((a, b) => a - b)).toEqual(Array.from({ length: CARDS }, (_, index) => index));
  });

  it('shows the English word below 8 and the translation from 8', () => {
    const english = board.layout.indexOf(0);
    const ukrainian = board.layout.indexOf(8);
    expect(localFace(board, english)).toEqual({ text: board.pairs[0]?.en, lang: 'en' });
    expect(localFace(board, ukrainian)).toEqual({ text: board.pairs[0]?.tr, lang: 'uk' });
  });

  it('flips by the same rules as the server: a first card, a wrong pair, the last pair with the time', () => {
    const first = localFlip(board, playing(), board.layout.indexOf(0), 2000);
    expect(first).toMatchObject({ pair: false, match: false, done: false });

    const open = { ...playing(), open: [board.layout.indexOf(0)], startedAt: 1000 };
    expect(localFlip(board, open, board.layout.indexOf(9), 2000)).toMatchObject({ pair: true, match: false, done: false });
    expect(localFlip(board, open, board.layout.indexOf(8), 2000)).toMatchObject({ pair: true, match: true, done: false });

    const almost = { ...open, matched: open.matched.map((_, card) => ![board.layout.indexOf(0), board.layout.indexOf(8)].includes(card)) };
    const last = localFlip(board, almost, board.layout.indexOf(8), 31000);
    expect(last).toMatchObject({ done: true, finish: { ms: 30000, paced: false, bestMs: null } });
    expect(last.finish?.pairs).toEqual(board.pairs);
  });

  it('counts from the flip itself when the clock never started', () => {
    const almost = { ...playing(), open: [board.layout.indexOf(0)], matched: playing().matched.map((_, card) => ![board.layout.indexOf(0), board.layout.indexOf(8)].includes(card)) };
    expect(localFlip(board, almost, board.layout.indexOf(8), 5000).finish?.ms).toBe(0);
  });
});

describe('reduceMemory', () => {
  it('loads a board, with the cards found before face up and the clock started', () => {
    expect(reduceMemory(initialMemoryState, { type: 'loading' }).phase).toBe('loading');
    const fresh = playing();
    expect(fresh).toMatchObject({ phase: 'playing', startedAt: null, open: [] });
    const resumed = reduceMemory(initialMemoryState, { type: 'loaded', found: [{ card: 2, face }, { card: 5, face: { text: 'кіт', lang: 'uk' } }], now: 1000 });
    expect(resumed.matched[2] && resumed.matched[5]).toBe(true);
    expect(resumed.faces[5]).toEqual({ text: 'кіт', lang: 'uk' });
    expect(resumed.startedAt).toBe(1000);
    expect(pairsFound(resumed)).toBe(1);
  });

  it('flips a first card, then a wrong one, which turn back on hide', () => {
    let state = reduceMemory(playing(), { type: 'flip', card: 3, now: 1500 });
    expect(state).toMatchObject({ pending: 3, startedAt: 1500 });
    state = reduceMemory(state, { type: 'flipped', reply: reply({ card: 3 }), now: 1600 });
    expect(state).toMatchObject({ pending: null, open: [3], flips: 1 });
    expect(canFlip(state, 3)).toBe(false);
    state = reduceMemory(state, { type: 'flip', card: 7, now: 1700 });
    state = reduceMemory(state, { type: 'flipped', reply: reply({ card: 7, pair: true, face: { text: 'пес', lang: 'uk' } }), now: 1800 });
    expect(state).toMatchObject({ open: [3, 7], wrong: 1, flips: 2, startedAt: 1500 });
    expect(openSameLanguage(state)).toBe(false);
    expect(reduceMemory(state, { type: 'hide', cards: [7, 3] })).toBe(state);
    const hidden = reduceMemory(state, { type: 'hide', cards: [3, 7] });
    expect(hidden.open).toEqual([]);
    expect(hidden.faces[3]).toBeNull();
    expect(reduceMemory(hidden, { type: 'hide', cards: [3, 7] })).toBe(hidden);
  });

  it('turns two cards in one language back without a wrong pair', () => {
    let state = reduceMemory(playing(), { type: 'flip', card: 3, now: 1500 });
    state = reduceMemory(state, { type: 'flipped', reply: reply({ card: 3 }), now: 1600 });
    state = reduceMemory(state, { type: 'flip', card: 7, now: 1700 });
    state = reduceMemory(state, { type: 'flipped', reply: reply({ card: 7, pair: true, face: { text: 'dog', lang: 'en' } }), now: 1800 });
    expect(state).toMatchObject({ open: [3, 7], wrong: 0, flips: 2 });
    expect(openSameLanguage(state)).toBe(true);
    expect(sameLanguage(face, null)).toBe(false);
    expect(sameLanguage(undefined, face)).toBe(false);
  });

  it('ends a board being played, and nothing else', () => {
    expect(reduceMemory(initialMemoryState, { type: 'end', now: 5 })).toBe(initialMemoryState);
    expect(reduceMemory(playing(), { type: 'end', now: 5 })).toMatchObject({ phase: 'ended', finishedAt: null });
    const started = { ...playing(), startedAt: 1000, open: [2], pending: 4 };
    expect(reduceMemory(started, { type: 'end', now: 3000 })).toMatchObject({ phase: 'ended', open: [], pending: null, finishedAt: 3000 });
  });

  it('turns two wrong cards back at once when another card is tapped', () => {
    const wrong = { ...playing(), open: [3, 7], faces: playing().faces.map((_, card) => ([3, 7].includes(card) ? face : null)) };
    expect(canFlip(wrong, 3)).toBe(true);
    const next = reduceMemory(wrong, { type: 'flip', card: 9, now: 2000 });
    expect(next.open).toEqual([]);
    expect(next.faces[3]).toBeNull();
  });

  it('keeps a found pair, and ends with the last one', () => {
    let state: MemoryState = { ...playing(), open: [1] };
    state = reduceMemory(state, { type: 'flipped', reply: reply({ card: 4, pair: true, match: true }), now: 2000 });
    expect(state.matched[1] && state.matched[4]).toBe(true);
    expect(canFlip(state, 4)).toBe(false);
    const finish = { ms: 20000, paced: true, bestMs: null, pairs: [] };
    state = reduceMemory({ ...state, open: [2] }, { type: 'flipped', reply: reply({ card: 6, pair: true, match: true, done: true, finish }), now: 3000 });
    expect(state).toMatchObject({ phase: 'done', finishedAt: 3000, finish });
  });

  it('stops on a failure and starts over on reset', () => {
    const failed = reduceMemory({ ...playing(), pending: 2 }, { type: 'failed' });
    expect(failed).toMatchObject({ phase: 'failed', pending: null });
    expect(canFlip(failed, 0)).toBe(false);
    expect(reduceMemory(failed, { type: 'reset' })).toBe(initialMemoryState);
  });

  it('takes no flip while one waits for the server, or off the board', () => {
    expect(canFlip({ ...playing(), pending: 1 }, 2)).toBe(false);
    expect(canFlip(playing(), -1)).toBe(false);
    expect(canFlip(playing(), CARDS)).toBe(false);
  });
});

describe('the clock', () => {
  it('runs from the first flip to the last pair', () => {
    expect(elapsedMs({ startedAt: null, finishedAt: null }, 5000)).toBe(0);
    expect(elapsedMs({ startedAt: 1000, finishedAt: null }, 5000)).toBe(4000);
    expect(elapsedMs({ startedAt: 1000, finishedAt: 3000 }, 5000)).toBe(2000);
  });

  it('shows seconds with one decimal in the interface language', () => {
    expect(formatSeconds(42_380, 'en')).toBe('42.3');
    expect(formatSeconds(42_380, 'uk')).toBe('42,3');
    expect(formatSeconds(0, 'en')).toBe('0.0');
  });
});

describe('openWords', () => {
  it('lists the words face up now, skipping a card not answered yet', () => {
    const faces = [{ text: 'cat', lang: 'en' as const }, null, { text: 'кіт', lang: 'uk' as const }];
    expect(openWords({ open: [0, 2], faces })).toEqual(['cat', 'кіт']);
    expect(openWords({ open: [1], faces })).toEqual([]);
  });
});
