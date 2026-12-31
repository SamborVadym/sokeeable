/** The games whose wrong answers come back in My mistakes. */
export type MistakeGame = 'grammar-quiz' | 'english-traps' | 'sentence-builder' | 'listen-and-type' | 'phrasal-verbs' | 'irregular-verbs' | 'tense-detective' | 'verb-shuffle';

/** The player's mistakes still to put right: in total and from each game (`my_mistakes`). */
export type MistakeCount = { total: number } & Readonly<Record<MistakeGame, number>>;
