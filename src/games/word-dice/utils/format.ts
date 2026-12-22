import { MAX_SCORED_LETTERS, MIN_LETTERS, pointsFor } from './grid';

/** How a tile's face is written: one capital letter, or "Qu". */
export const faceLabel = (tile: string): string => (tile === 'qu' ? 'Qu' : tile.toUpperCase());

/** The clock turns red for the last 15 seconds. */
export const hurry = (secondsLeft: number): boolean => secondsLeft <= 15;

/** The points table on the start screen: 3 to 6 letters, then "7+ letters" (longer words score like 7 letters). */
export const POINT_ROWS: readonly { letters: number; points: number; orMore: boolean }[] = Array.from(
  { length: MAX_SCORED_LETTERS - MIN_LETTERS + 1 },
  (_, i) => {
    const letters = MIN_LETTERS + i;
    return { letters, points: pointsFor('a'.repeat(letters)), orMore: letters === MAX_SCORED_LETTERS };
  },
);

/** What the results say about the score: offline, ended early, sign in, a first score, a record, or the best so far. */
export const resultNoteKey = ({ online, signedIn, ended, counted, score, best }: { online: boolean; signedIn: boolean; ended: boolean; counted: boolean; score: number; best: number | null }):
  | 'results.offline'
  | 'results.ended'
  | 'results.signIn'
  | 'results.first'
  | 'results.record'
  | 'results.best' => {
  if (!online) return 'results.offline';
  if (ended) return 'results.ended';
  if (!signedIn || !counted) return 'results.signIn';
  if (best === null) return 'results.first';
  return score > best ? 'results.record' : 'results.best';
};
