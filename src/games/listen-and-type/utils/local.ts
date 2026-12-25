import { freshFirst } from '../../../utils/recentPicks';
import type { BankItem, ListenItem, ListenKind, ListenReply, ListenStart, Mark, Tier } from '../types/listen';
import { isRight } from '../../../utils/dictation';
import { ROUND_LENGTH } from './round';

/** A round played in the browser (no server): its items, with the answers, and the marks so far. It counts nowhere. */
export type LocalRound = { kind: ListenKind; items: readonly BankItem[]; marks: Mark[] };

const viewOf = (item: BankItem, pos: number): ListenItem => ({ pos, text: item.text, meaning: item.meaning ?? null, uk: item.uk ?? null });

/** How an answer went: wrong, right after its clue, or right. */
export const markOf = (correct: boolean, clue: boolean): Mark => {
  if (!correct) return 'w';
  return clue ? 'c' : 'r';
};

/** Ten items of the kind and tier, the ones the tab hasn't dealt lately first, as the server deals them. */
export const localRound = (bank: readonly BankItem[], kind: ListenKind, tier: Tier, recent: readonly string[], random: () => number): LocalRound => {
  const pool = bank.filter((item) => item.kind === kind && item.tier === tier);
  const order = freshFirst(
    pool.map(({ text }) => text),
    recent,
    random,
  ).slice(0, ROUND_LENGTH);
  const byText = new Map(pool.map((item) => [item.text, item]));
  return { kind, items: order.map((text) => byText.get(text) as BankItem), marks: [] };
};

/** How a local round starts, as `start_listen_run` replies. */
export const localStart = (round: LocalRound): ListenStart => ({
  run: 'local',
  kind: round.kind,
  total: round.items.length,
  item: viewOf(round.items[0] as BankItem, 1),
});

/** Checks the current item's answer in the browser, as `answer_listen` does (a local round never counts). */
export const localReply = (round: LocalRound, typed: string, clue: boolean): ListenReply => {
  const pos = round.marks.length;
  const item = round.items[pos] as BankItem;
  const correct = isRight(typed, item.text, item.accept);
  const mark = markOf(correct, clue);
  round.marks.push(mark);
  const over = round.marks.length >= round.items.length;
  const next = round.items[pos + 1];
  return {
    correct,
    mark,
    text: item.text,
    accept: item.accept ?? [],
    meaning: item.meaning ?? null,
    uk: item.uk ?? null,
    right: round.marks.filter((m) => m !== 'w').length,
    clean: round.marks.filter((m) => m === 'r').length,
    over,
    next: over || !next ? null : viewOf(next, pos + 2),
    counted: false,
    points: 0,
  };
};
