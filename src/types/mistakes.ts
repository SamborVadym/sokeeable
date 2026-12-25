/** The games whose wrong answers come back in My mistakes. */
export type MistakeGame = 'grammar-quiz' | 'english-traps' | 'sentence-builder' | 'swipe-cards' | 'listen-and-type';

/** The player's mistakes still to put right: in total and from each game (`my_mistakes`). */
export type MistakeCount = { total: number } & Readonly<Record<MistakeGame, number>>;
