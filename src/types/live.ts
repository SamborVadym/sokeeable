import type { DuelGame } from './duelRecord';

/** A live signal from the server: what changed, never the data itself (the page reads that again). */
export type LiveSignal = { event: string; payload: Record<string, unknown> };

/** The last duel the server said changed, with a number that goes up on every signal (the same duel can change twice). */
export type DuelPing = { game: DuelGame; id: string; seq: number };
