import type { AchievementId } from './achievements';

/** Where the signed-in player stands, read when a round starts and again on its end screen. */
export type RoundProgress = {
  userId: string;
  /** This league week (from Monday 00:00 UTC) and the player's points in it. */
  week: string;
  points: number;
  /** Days in a row with a result, and results today (the player's local day). */
  streak: number;
  today: number;
  /** Badge levels reached, per badge. */
  levels: Readonly<Partial<Record<AchievementId, number>>>;
};

/** A badge level reached in the round. */
type NewBadge = { id: AchievementId; emoji: string; level: number; levels: number };

/** What one round earned: shown under Kee on the end screen. */
export type RoundRewards = {
  /** League points gained this week. */
  points: number;
  /** The streak, when the round started or lengthened it; null otherwise. */
  streak: number | null;
  /** The round reached today's goal (it wasn't reached before). */
  goal: boolean;
  badges: NewBadge[];
};
