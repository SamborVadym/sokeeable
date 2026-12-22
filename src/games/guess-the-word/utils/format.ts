import type { GuessFinish, Mark } from '../types/guess';

/**
 * What the end screen says under the word: left early, played in the browser, sign in, or the points it scored (or
 * that it wasn't found).
 */
export const resultNoteKey = ({ finish, online, signedIn }: { finish: GuessFinish; online: boolean; signedIn: boolean }):
  | 'results.ended'
  | 'results.offline'
  | 'results.signIn'
  | 'results.points'
  | 'results.noPoints' => {
  if (finish.ended) return 'results.ended';
  if (!online) return 'results.offline';
  if (!signedIn || !finish.counted) return 'results.signIn';
  return finish.solved ? 'results.points' : 'results.noPoints';
};

/** The width of each bar of the tries chart, as a share of the most common number of tries (at least a sliver). */
export const barWidths = (tries: readonly number[]): number[] => {
  const most = Math.max(1, ...tries);
  return tries.map((count) => Math.max(8, Math.round((count / most) * 100)));
};

/** Where a tile is while a round is on: the cell the next letter goes into, another cell of the row being typed, or neither. */
export type TileFocus = 'next' | 'row' | null;

/**
 * What a tile of the grid shows: a marked letter, a letter being typed, the cell the next letter goes into, an empty
 * cell of the row being typed, or an empty cell of a later row.
 */
export const tileState = (letter: string, mark: Mark | null, focus: TileFocus = null): Mark | 'typed' | 'next' | 'row' | 'empty' => {
  if (mark) return mark;
  if (letter) return 'typed';
  return focus ?? 'empty';
};

/** Which cell of a row has the focus: the next letter's cell of the row being typed, the rest of that row, or none. */
export const focusOf = ({ current, active, slot, typed }: { current: boolean; active: boolean; slot: number; typed: number }): TileFocus => {
  if (!current || !active) return null;
  return slot === typed ? 'next' : 'row';
};

/** The end screen's heading: left early, found (in how many tries), or not found. */
export const headingKey = (finish: GuessFinish): 'results.endedTitle' | 'results.found' | 'results.notFound' => {
  if (finish.ended) return 'results.endedTitle';
  return finish.solved ? 'results.found' : 'results.notFound';
};
