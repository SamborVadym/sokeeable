import type { ListenKind, Mark } from '../types/listen';

/** League points for a round: each item right without a clue, 1 for a word and 2 for a sentence. As `listen_points`. */
export const pointsFor = (kind: ListenKind, marks: readonly Mark[]): number => marks.filter((mark) => mark === 'r').length * (kind === 'sentence' ? 2 : 1);
