/** One round as the database hands it out: the big word, every word that can be built from it, and translations. */
export type Round = {
  bigWord: string;
  /** Every answer of 3+ letters, longest first (the minimum-length setting is applied in the browser). */
  answers: string[];
  /** Ukrainian translations of the big word and the answers that have one. */
  translations: Record<string, string>;
};

/** What the database answered: a whole round, or only the big word when the browser already has that round. */
export type RoundReply = { kind: 'round'; round: Round } | { kind: 'known'; bigWord: string };

/** One round's own rules: its shortest word and its length (null: the player's setting). */
export type RoundRules = { minLength: number; seconds: number | null };

/** Where a game gets its rounds when the database is there: a round (null = none), else the bundled dictionary. */
export type RoundSource = {
  /** `skip`: the big word of a friend's shared result, which a random round never deals. */
  load: (day?: string, skip?: string | null) => Promise<Round | null>;
  fallback: () => Promise<ReadonlySet<string>>;
};
