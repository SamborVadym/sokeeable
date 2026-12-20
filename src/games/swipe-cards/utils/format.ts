/** The clock turns red for the last 10 seconds. */
export const hurry = (secondsLeft: number): boolean => secondsLeft <= 10;

/** "0:45". */
export const formatClock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

/** What the results say about the score: offline, ended early, sign in, a first score, a record, or the best so far. */
export const resultNoteKey = ({ online, signedIn, ended, counted, score, best }: { online: boolean; signedIn: boolean; ended: boolean; counted: boolean; score: number; best: number | null }):
  | 'results.offline'
  | 'results.ended'
  | 'results.signIn'
  | 'results.notCounted'
  | 'results.first'
  | 'results.record'
  | 'results.best' => {
  if (!online) return 'results.offline';
  if (ended) return 'results.ended';
  if (!signedIn) return 'results.signIn';
  if (!counted) return 'results.notCounted';
  if (best === null) return 'results.first';
  return score > best ? 'results.record' : 'results.best';
};
