import { freshFirst } from '../../../utils/recentPicks';
import { shuffle } from '../../../utils/seededRandom';
import type { BankItem, Mark, MeaningReply, RoundLesson, SentenceReply, Tense, TenseItem, TenseStart } from '../types/tense';
import { markOf } from './results';
import { ROUND_LENGTH } from './round';

/** A round played in the browser (no server): its situations, with the answers, and how each went. It counts nowhere. */
export type LocalRound = { lesson: RoundLesson; items: readonly BankItem[]; marks: Mark[]; meaningRight: boolean | null; random: () => number };

/** A situation as the player gets it: the two sentences in a mixed order, as `tense_item_view` deals them. */
const viewOf = (round: LocalRound, item: BankItem, pos: number): TenseItem => ({
  pos,
  lesson: item.lesson,
  situation: item.situation,
  options: shuffle([item.sentence, item.wrong], round.random),
  meaning: round.lesson !== 0,
});

/** Ten situations of the lesson (of every lesson in the mixed round), the ones the tab hasn't dealt lately first, as the server deals them. */
export const localRound = (bank: readonly BankItem[], lesson: RoundLesson, recent: readonly string[], random: () => number): LocalRound => {
  const pool = lesson === 0 ? bank : bank.filter((item) => item.lesson === lesson);
  const order = freshFirst(
    pool.map(({ sentence }) => sentence),
    recent,
    random,
  ).slice(0, ROUND_LENGTH);
  const bySentence = new Map(pool.map((item) => [item.sentence, item]));
  return { lesson, items: order.map((sentence) => bySentence.get(sentence) as BankItem), marks: [], meaningRight: null, random };
};

/** How a local round starts, as `start_tense_run` replies. */
export const localStart = (round: LocalRound): TenseStart => ({
  run: 'local',
  lesson: round.lesson,
  total: round.items.length,
  item: viewOf(round, round.items[0] as BankItem, 1),
});

/** Checks the meaning of the current situation in the browser, as `answer_tense_meaning` does. */
export const localMeaning = (round: LocalRound, tense: Tense): MeaningReply => {
  const item = round.items[round.marks.length] as BankItem;
  round.meaningRight = tense === item.tense;
  return { correct: round.meaningRight, tense: item.tense };
};

/** Checks the current situation's sentence in the browser, as `answer_tense` does (a local round never counts). */
export const localReply = (round: LocalRound, picked: string): SentenceReply => {
  const pos = round.marks.length;
  const item = round.items[pos] as BankItem;
  const correct = picked === item.sentence;
  const mark = markOf(correct, round.lesson === 0 || round.meaningRight === true);
  round.marks.push(mark);
  round.meaningRight = null;
  const over = round.marks.length >= round.items.length;
  const next = round.items[pos + 1];
  return {
    correct,
    mark,
    answer: item.sentence,
    tense: item.tense,
    whyEn: item.whyEn,
    whyUk: item.whyUk,
    right: round.marks.filter((one) => one === 'r').length,
    over,
    next: over || !next ? null : viewOf(round, next, pos + 2),
    counted: false,
    points: 0,
  };
};
