import type { CardFace, FallbackPair, FlipReply, LocalBoard, MemoryAction, MemoryState, SecondLanguage, WordPair } from '../types/memory';

/** 8 pairs: 16 cards in a 4 × 4 grid. */
export const PAIRS = 8;
export const CARDS = PAIRS * 2;

/** How long two cards that don't match stay face up before they turn back. */
export const MISMATCH_MS = 900;

const empty = <T>(value: T): T[] => Array.from({ length: CARDS }, () => value);

export const initialMemoryState: MemoryState = {
  phase: 'intro',
  faces: empty(null),
  matched: empty(false),
  open: [],
  pending: null,
  flips: 0,
  wrong: 0,
  startedAt: null,
  finishedAt: null,
  finish: null,
};

/** Whether a tap on a card flips it: during play, nothing waiting for the server, not found, not the face-up first card. */
export const canFlip = (state: MemoryState, card: number): boolean =>
  state.phase === 'playing' &&
  state.pending === null &&
  card >= 0 &&
  card < CARDS &&
  !state.matched[card] &&
  !(state.open.length === 1 && state.open[0] === card);

/** Whether two face-up cards are in the same language (and so can't be a pair). */
export const sameLanguage = (first: CardFace | null | undefined, second: CardFace | null | undefined): boolean =>
  first !== null && first !== undefined && second !== null && second !== undefined && first.lang === second.lang;

/** The two face-up cards that don't match are in one language: they turn back without counting as a wrong pair. */
export const openSameLanguage = (state: Pick<MemoryState, 'faces' | 'open'>): boolean =>
  state.open.length === 2 && sameLanguage(state.faces[state.open[0] as number], state.faces[state.open[1] as number]);

const set = <T>(list: readonly T[], at: readonly number[], value: T): T[] => list.map((item, index) => (at.includes(index) ? value : item));

const withoutFaces = (faces: readonly (CardFace | null)[], cards: readonly number[]) => set(faces, cards, null);

/** The game's states: loading a board, flipping cards (one server answer at a time), two wrong cards turning back, the end. */
export const reduceMemory = (state: MemoryState, action: MemoryAction): MemoryState => {
  switch (action.type) {
    case 'loading':
      return { ...initialMemoryState, phase: 'loading' };
    case 'loaded': {
      const cards = action.found.map(({ card }) => card);
      const faces = initialMemoryState.faces.map((_, index) => action.found.find(({ card }) => card === index)?.face ?? null);
      // A duel turn picked up again: its clock was already running on the server, so the browser's starts now.
      return { ...initialMemoryState, phase: 'playing', faces, matched: set(initialMemoryState.matched, cards, true), startedAt: cards.length > 0 ? action.now : null };
    }
    case 'flip': {
      // A tap while two wrong cards are still up turns them back at once.
      const turnBack = state.open.length === 2 ? state.open : [];
      return {
        ...state,
        faces: withoutFaces(state.faces, turnBack),
        open: turnBack.length > 0 ? [] : state.open,
        pending: action.card,
        startedAt: state.startedAt ?? action.now,
      };
    }
    case 'flipped': {
      const { reply } = action;
      const faces = set(state.faces, [reply.card], reply.face);
      const base = { ...state, faces, pending: null, flips: state.flips + 1 };
      if (!reply.pair) return { ...base, open: [reply.card] };
      const first = state.open[0] as number;
      // Two English (or two Ukrainian) cards can never be a pair, so they only turn back: no wrong pair.
      if (!reply.match) return { ...base, open: [first, reply.card], wrong: state.wrong + (sameLanguage(state.faces[first], reply.face) ? 0 : 1) };
      const matched = set(state.matched, [first, reply.card], true);
      if (!reply.done) return { ...base, open: [], matched };
      return { ...base, open: [], matched, phase: 'done', finishedAt: action.now, finish: reply.finish };
    }
    case 'hide':
      // Only the same two cards, still up (a tap may have turned them back already).
      if (state.open.length !== 2 || state.open.some((card, index) => card !== action.cards[index])) return state;
      return { ...state, faces: withoutFaces(state.faces, state.open), open: [] };
    case 'failed':
      return { ...state, phase: 'failed', pending: null };
    case 'end':
      // Only a board being played can be left; the clock stops where it was.
      if (state.phase !== 'playing') return state;
      return { ...state, phase: 'ended', open: [], pending: null, finishedAt: state.startedAt === null ? null : action.now };
    case 'reset':
      return initialMemoryState;
  }
};

/** Shuffles a copy of a list (Fisher-Yates) with the given random source. */
export const shuffle = <T>(items: readonly T[], random: () => number): T[] => {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [copy[index], copy[other]] = [copy[other] as T, copy[index] as T];
  }
  return copy;
};

/** A board from a list of pairs in a second language: 8 random pairs, and the 16 cards in a random order. */
export const makeLocalBoard = (pool: readonly FallbackPair[], lang: SecondLanguage, random: () => number): LocalBoard => ({
  lang,
  pairs: shuffle(pool, random)
    .slice(0, PAIRS)
    .map((pair) => ({ en: pair.en, tr: pair[lang] })),
  layout: shuffle(
    Array.from({ length: CARDS }, (_, index) => index),
    random,
  ),
});

/** What a card of a browser board shows. */
export const localFace = (board: LocalBoard, card: number): CardFace => {
  const value = board.layout[card] as number;
  const pair = board.pairs[value % PAIRS] as WordPair;
  return value < PAIRS ? { text: pair.en, lang: 'en' } : { text: pair.tr, lang: board.lang };
};

/** A flip on a browser board, by the same rules as the server's `flip_memory_card`. The time is the browser's. */
export const localFlip = (board: LocalBoard, state: MemoryState, card: number, now: number): FlipReply => {
  const face = localFace(board, card);
  const first = state.open.length === 1 ? (state.open[0] as number) : null;
  if (first === null) return { card, face, pair: false, match: false, done: false, finish: null };
  const match = (board.layout[card] as number) % PAIRS === (board.layout[first] as number) % PAIRS;
  const done = match && state.matched.filter(Boolean).length === CARDS - 2;
  const finish = done ? { ms: now - (state.startedAt ?? now), paced: false, bestMs: null, pairs: [...board.pairs] } : null;
  return { card, face, pair: true, match, done, finish };
};

/** The time on the clock: from the first flip to the last pair (or now), in milliseconds. */
export const elapsedMs = (state: Pick<MemoryState, 'startedAt' | 'finishedAt'>, now: number): number =>
  state.startedAt === null ? 0 : Math.max(0, (state.finishedAt ?? now) - state.startedAt);

/** Seconds with one decimal, in the interface language's way of writing numbers ("42.3", "42,3"). */
export const formatSeconds = (ms: number, language: string): string =>
  (Math.floor(ms / 100) / 10).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Pairs found so far. */
export const pairsFound = (state: Pick<MemoryState, 'matched'>): number => state.matched.filter(Boolean).length / 2;

/** The words face up now, for screen readers: a card that turns over has no other way to be heard. */
export const openWords = (state: Pick<MemoryState, 'open' | 'faces'>): string[] =>
  state.open.flatMap((card) => {
    const face = state.faces[card];
    return face ? [face.text] : [];
  });
