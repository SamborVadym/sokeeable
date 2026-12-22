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

/** What a tile of the grid shows: nothing yet, a letter being typed, or a marked letter. */
export const tileState = (letter: string, mark: Mark | null): Mark | 'typed' | 'empty' => {
  if (mark) return mark;
  return letter ? 'typed' : 'empty';
};

/** The end screen's heading: left early, found (in how many tries), or not found. */
export const headingKey = (finish: GuessFinish): 'results.endedTitle' | 'results.found' | 'results.notFound' => {
  if (finish.ended) return 'results.endedTitle';
  return finish.solved ? 'results.found' : 'results.notFound';
};
