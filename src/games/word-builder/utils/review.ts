import type { ReviewGrade } from '../../../types/review';

/** A card of the session; a retry is a word missed earlier in it, shown once more at the end and not sent again. */
export type ReviewCard = { word: string; retry: boolean };

export type ReviewTally = Record<ReviewGrade, number>;

/** One review session: the cards, where the player is, whether the meaning shows, and the first answers so far. */
export type ReviewSession = {
  cards: readonly ReviewCard[];
  index: number;
  revealed: boolean;
  tally: ReviewTally;
  done: boolean;
};

const EMPTY_TALLY: ReviewTally = { again: 0, hard: 0, good: 0 };

export const startSession = (words: readonly string[]): ReviewSession => ({
  cards: words.map((word) => ({ word, retry: false })),
  index: 0,
  revealed: false,
  tally: EMPTY_TALLY,
  done: words.length === 0,
});

export const currentCard = (session: ReviewSession): ReviewCard | null =>
  session.done ? null : (session.cards[session.index] ?? null);

export const reveal = (session: ReviewSession): ReviewSession => (session.done ? session : { ...session, revealed: true });

/**
 * The answer to the card on screen. A first answer counts (and is the one the database gets); a word the player
 * didn't know comes back once at the end of the session, for practice only.
 */
export const answer = (session: ReviewSession, grade: ReviewGrade): ReviewSession => {
  const card = currentCard(session);
  if (!card || !session.revealed) return session;
  const cards = !card.retry && grade === 'again' ? [...session.cards, { word: card.word, retry: true }] : session.cards;
  const tally = card.retry ? session.tally : { ...session.tally, [grade]: session.tally[grade] + 1 };
  const index = session.index + 1;
  return { cards, index, revealed: false, tally, done: index >= cards.length };
};

/** Ends the session early (End game): the answers given so far stay. */
export const finishSession = (session: ReviewSession): ReviewSession => ({ ...session, revealed: false, done: true });

/** How many words got a first answer. */
export const answered = (tally: ReviewTally): number => tally.again + tally.hard + tally.good;

/** Words still due after this session, from how many were due when it started. */
export const dueLeft = (dueAtStart: number, tally: ReviewTally): number => Math.max(0, dueAtStart - answered(tally));

/** Position on screen: "word 3 of 10" counts first answers only, the retries come after as "one more time". */
export const progressOf = (session: ReviewSession): { position: number; total: number; retry: boolean } => {
  const firsts = session.cards.filter((card) => !card.retry).length;
  const card = currentCard(session);
  return { position: Math.min(session.index + 1, firsts), total: firsts, retry: card?.retry ?? false };
};
