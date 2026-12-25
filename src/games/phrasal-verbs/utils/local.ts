import { freshFirst } from '../../../utils/recentPicks';
import { shuffle } from '../../../utils/seededRandom';
import type { BankItem, PhrasalItem, PhrasalReply, PhrasalStart, Tier } from '../types/phrasal';
import { ROUND_LENGTH } from './round';

/** A round played in the browser (no server): its sentences, with the answers, and how each answer went. It counts nowhere. */
export type LocalRound = { items: readonly BankItem[]; marks: boolean[]; random: () => number };

/** A sentence as the player gets it: the four options in a mixed order, as `phrasal_item_view` deals them. */
const viewOf = (item: BankItem, pos: number, random: () => number): PhrasalItem => ({
  pos,
  sentence: item.sentence,
  options: shuffle([item.answer, ...item.wrong], random),
});

/** Ten sentences of the tier, the ones the tab hasn't dealt lately first, as the server deals them. */
export const localRound = (bank: readonly BankItem[], tier: Tier, recent: readonly string[], random: () => number): LocalRound => {
  const pool = bank.filter((item) => item.tier === tier);
  const order = freshFirst(
    pool.map(({ sentence }) => sentence),
    recent,
    random,
  ).slice(0, ROUND_LENGTH);
  const bySentence = new Map(pool.map((item) => [item.sentence, item]));
  return { items: order.map((sentence) => bySentence.get(sentence) as BankItem), marks: [], random };
};

/** How a local round starts, as `start_phrasal_run` replies. */
export const localStart = (round: LocalRound): PhrasalStart => ({
  run: 'local',
  total: round.items.length,
  item: viewOf(round.items[0] as BankItem, 1, round.random),
});

/** Checks the current sentence's answer in the browser, as `answer_phrasal` does (a local round never counts). */
export const localReply = (round: LocalRound, picked: string): PhrasalReply => {
  const pos = round.marks.length;
  const item = round.items[pos] as BankItem;
  const correct = picked === item.answer;
  round.marks.push(correct);
  const over = round.marks.length >= round.items.length;
  const next = round.items[pos + 1];
  return {
    correct,
    answer: item.answer,
    phrase: item.phrase,
    meaning: item.meaning,
    uk: item.uk,
    right: round.marks.filter(Boolean).length,
    over,
    next: over || !next ? null : viewOf(next, pos + 2, round.random),
    counted: false,
    points: 0,
  };
};
