/** Kee, Sokeeable's mascot (a speech bubble), and how it looks right now. */
export type MascotMood = 'neutral' | 'happy' | 'encourage' | 'thinking';

/** The two things Kee says at the end of a round: a cheer after a good one, a kind word after a weak one. */
export type CheerMood = Extract<MascotMood, 'happy' | 'encourage'>;
