/** The groups of pictures, as the database names them. */
type PictureCategory = 'animals' | 'food' | 'things' | 'nature' | 'transport' | 'clothes';

/** What a round is made of: one group, or a mix of all of them. */
export type PictureGroup = PictureCategory | 'all';

/** A picture as the server hands it out: its number in the round (1-10), the emoji and three English words, the right one among them. */
export type Picture = { id: number; emoji: string; options: readonly string[] };

/** A picture of the bundled set, with its answer (for playing without the server). */
export type LocalPicture = { emoji: string; word: string; uk: string; category: PictureCategory };

/** The reply to a tap: a wrong word gives nothing away; the right one comes with its Ukrainian word. */
export type TapReply = { correct: false } | { correct: true; word: string; uk: string; firstTry: boolean };

/** A picture once named: the right word, its Ukrainian word, and whether it was the first tap (a star). */
export type NamedPicture = { emoji: string; word: string; uk: string; firstTry: boolean };

type Phase = 'intro' | 'loading' | 'playing' | 'finished';

export type RoundState = {
  phase: Phase;
  pictures: readonly Picture[];
  /** The picture on screen (0-9). */
  step: number;
  /** The wrong words tapped on the current picture. */
  wrong: readonly string[];
  /** Every picture named so far, in order. The current one is named once `named.length > step`. */
  named: readonly NamedPicture[];
  /** A tap is being checked. */
  checking: boolean;
  /** The last tap couldn't be checked (the connection was lost). */
  failed: boolean;
  /** The round was stopped with End game: it shows the pictures named so far, and it doesn't count. */
  ended: boolean;
};

export type RoundAction =
  | { type: 'loading' }
  | { type: 'loaded'; pictures: readonly Picture[] }
  | { type: 'checking' }
  | { type: 'replied'; option: string; reply: TapReply }
  | { type: 'failed' }
  | { type: 'next' }
  | { type: 'end' };

/** The player's choices on the start screen: the group of pictures and whether words are read aloud. */
export type PictureSettings = { group: PictureGroup; sound: boolean };
