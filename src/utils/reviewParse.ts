import type { ReviewQueue, ReviewSummary, ReviewWord } from '../types/review';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const count = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null;

const reviewWord = (value: unknown): ReviewWord[] => {
  if (!isRecord(value) || typeof value['word'] !== 'string') return [];
  const box = count(value['box']);
  const reviews = count(value['reviews']);
  return box === null || reviews === null ? [] : [{ word: value['word'], box, reviews }];
};

/** `review_words`' answer, or null when it isn't one. */
export const parseReviewQueue = (data: unknown): ReviewQueue | null => {
  if (!isRecord(data) || !Array.isArray(data['words'])) return null;
  const due = count(data['due']);
  return due === null ? null : { due, words: data['words'].flatMap(reviewWord) };
};

/** `review_summary`'s answer, or null when it isn't one. */
export const parseReviewSummary = (data: unknown): ReviewSummary | null => {
  if (!isRecord(data)) return null;
  const due = count(data['due']);
  const saved = count(data['saved']);
  return due === null || saved === null ? null : { due, saved };
};
