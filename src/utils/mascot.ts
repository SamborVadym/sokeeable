import type { CheerMood } from '../types/mascot';

/** Kee's lines for each mood (texts in `common`). */
export const CHEER_LINES = {
  happy: ['mascot.happy.1', 'mascot.happy.2', 'mascot.happy.3', 'mascot.happy.4'],
  encourage: ['mascot.encourage.1', 'mascot.encourage.2', 'mascot.encourage.3', 'mascot.encourage.4'],
} as const;

export type CheerLineKey = (typeof CHEER_LINES)[CheerMood][number];

/** A good round makes Kee happy; anything else gets encouragement, never a sad face. */
export const cheerMood = (good: boolean): CheerMood => (good ? 'happy' : 'encourage');

/** Good when at least `share` of the answers were right (70% by default); an empty round is not good. */
export const goodShare = (right: number, total: number, share = 0.7): boolean => total > 0 && right / total >= share;

/** One of Kee's lines, picked by a number from the round (the score), so it stays the same on every render. */
export const cheerLine = (mood: CheerMood, seed: number): CheerLineKey => {
  const lines = CHEER_LINES[mood];
  return lines[Math.abs(Math.trunc(seed)) % lines.length] ?? lines[0];
};
