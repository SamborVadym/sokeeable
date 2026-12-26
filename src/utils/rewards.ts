import { ACHIEVEMENTS } from '../data/achievements';
import type { AchievementProgress } from '../types/achievements';
import type { RoundProgress, RoundRewards } from '../types/rewards';
import { achievementStates } from './achievements';

/** Badge levels reached, per badge, from the server's counts. */
export const badgeLevels = (progress: AchievementProgress): RoundProgress['levels'] =>
  Object.fromEntries(achievementStates(progress).map(({ achievement, level }) => [achievement.id, level]));

/**
 * What changed between the start of a round and its end screen. Points count only within one league week (a round
 * that crosses into a new week shows the new week's points); a goal counts once, when it is first reached.
 */
export const roundRewards = (before: RoundProgress, after: RoundProgress, goal: number): RoundRewards => ({
  points: Math.max(0, after.week === before.week ? after.points - before.points : after.points),
  streak: after.streak > before.streak ? after.streak : null,
  goal: before.today < goal && after.today >= goal,
  badges: ACHIEVEMENTS.flatMap(({ id, emoji, levels }) => {
    const level = after.levels[id] ?? 0;
    return level > (before.levels[id] ?? 0) ? [{ id, emoji, level, levels: levels.length }] : [];
  }),
});

/** Nothing to show (yet): the round's result may still be on its way to the database. */
export const noRewards = ({ points, streak, goal, badges }: RoundRewards): boolean =>
  points === 0 && streak === null && !goal && badges.length === 0;

/** How long what an end screen read stays the start of the next round (Play again, or another game straight after). */
export const ROUND_END_REUSE_MS = 60_000;

/** Whether what an end screen read at `at` can stand for where `userId` starts a round now: theirs, recent and the same local day. */
export const reusableRoundEnd = (end: { progress: RoundProgress; at: number }, userId: string, now: number): boolean =>
  end.progress.userId === userId && now - end.at >= 0 && now - end.at < ROUND_END_REUSE_MS && new Date(end.at).toDateString() === new Date(now).toDateString();
