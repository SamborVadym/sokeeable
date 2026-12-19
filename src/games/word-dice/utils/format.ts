/** How a tile's face is written: one capital letter, or "Qu". */
export const faceLabel = (tile: string): string => (tile === 'qu' ? 'Qu' : tile.toUpperCase());

/** The clock turns red for the last 15 seconds. */
export const hurry = (secondsLeft: number): boolean => secondsLeft <= 15;

/** The points table on the start screen: 3 to 7 letters. */
export const POINT_ROWS: readonly { letters: number; points: number }[] = [3, 4, 5, 6, 7].map((letters) => ({ letters, points: letters - 2 }));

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
