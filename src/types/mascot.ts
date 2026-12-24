import type { AchievementId } from './achievements';

/** Kee, Sokeeable's mascot (a speech bubble), and how it looks right now. */
export type MascotMood = 'neutral' | 'happy' | 'encourage' | 'thinking';

/** The two things Kee says at the end of a round: a cheer after a good one, a kind word after a weak one. */
export type CheerMood = Extract<MascotMood, 'happy' | 'encourage'>;

/** Who talks to the player: Kee, or one of the animal friends a badge unlocks (picked on the profile). */
export type HelperId = 'kee' | 'cat' | 'bunny' | 'beagle' | 'owl' | 'fox' | 'lion' | 'turtle';

/** A helper and the badge level that unlocks it (none for Kee, who is always there). */
export type Helper = { id: HelperId; unlock: { badge: AchievementId; level: number } | null };
