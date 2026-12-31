import type { jsPDF } from 'jspdf';
import type { DataReport, RunTotals } from '../types/accountData';
import type { Language, MessageKey, Translate } from '../types/i18n';
import { reportDate } from '../utils/dataReport';
import { LANGUAGES } from '../utils/i18n';
import { TIER_KEYS } from '../utils/league';

/** The PDF library or the report's font could not be loaded, for example from an outdated open tab or a lost connection. */
export class ReportLoadError extends Error {}

/** A4 portrait, in millimetres. */
const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN = 18;
const CONTENT_WIDTH = PAGE_WIDTH - 2 * MARGIN;
const FOOTER_SPACE = 16;
const LINE = 6;
const LABEL_WIDTH = 72;
const FAMILY = 'NotoSans';

type Colour = readonly [number, number, number];
const INK: Colour = [15, 23, 42];
const MUTED: Colour = [100, 116, 139];
const ACCENT: Colour = [217, 119, 6];
const RULE: Colour = [226, 232, 240];
const HEADER_FILL: Colour = [241, 245, 249];

type Column = { title: string; width: number; align?: 'left' | 'right' };
type Pair = readonly [string, string];

/** jsPDF and the font are loaded only when someone asks for the report, so the app itself stays small. */
const loadParts = async () => {
  try {
    const [{ jsPDF: Pdf }, { REGULAR, BOLD }] = await Promise.all([import('jspdf'), import('./reportFonts')]);
    return { Pdf, regular: REGULAR, bold: BOLD };
  } catch (cause) {
    throw new ReportLoadError('Could not load the PDF report', { cause });
  }
};

/** Writes the report top to bottom, starting a new page whenever the next piece would not fit. */
const writer = (pdf: jsPDF) => {
  let y = MARGIN;
  const ensure = (height: number) => {
    if (y + height <= PAGE_HEIGHT - FOOTER_SPACE) return false;
    pdf.addPage();
    y = MARGIN;
    return true;
  };
  const style = (size: number, weight: 'normal' | 'bold', colour: Colour) => {
    pdf.setFont(FAMILY, weight);
    pdf.setFontSize(size);
    pdf.setTextColor(...colour);
  };
  const wrap = (text: string, width: number): string[] => pdf.splitTextToSize(text, width) as string[];

  const paragraph = (text: string, colour: Colour = INK) => {
    style(10, 'normal', colour);
    wrap(text, CONTENT_WIDTH).forEach((line) => {
      ensure(LINE);
      pdf.text(line, MARGIN, y);
      y += LINE;
    });
  };

  const tableRow = (columns: readonly Column[], cells: readonly string[], header: boolean) => {
    if (header) {
      pdf.setFillColor(...HEADER_FILL);
      pdf.rect(MARGIN, y - 4.5, CONTENT_WIDTH, LINE + 0.5, 'F');
    }
    style(9, header ? 'bold' : 'normal', header ? MUTED : INK);
    let x = MARGIN + 2;
    columns.forEach((column, index) => {
      const cell = cells[index] ?? '';
      if (column.align === 'right') pdf.text(cell, x + column.width - 4, y, { align: 'right' });
      else pdf.text(cell, x, y);
      x += column.width;
    });
    y += LINE;
  };

  return {
    title: (name: string, title: string, made: string) => {
      style(24, 'bold', ACCENT);
      pdf.text(name, MARGIN, y + 6);
      y += 15;
      style(15, 'bold', INK);
      pdf.text(title, MARGIN, y);
      y += 6;
      style(10, 'normal', MUTED);
      pdf.text(made, MARGIN, y);
      y += 6;
    },
    heading: (text: string) => {
      ensure(22);
      y += 6;
      style(13, 'bold', INK);
      pdf.text(text, MARGIN, y);
      y += 2.5;
      pdf.setDrawColor(...RULE);
      pdf.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
      y += 6.5;
    },
    subheading: (text: string) => {
      ensure(16);
      y += 2;
      style(11, 'bold', ACCENT);
      pdf.text(text, MARGIN, y);
      y += LINE;
    },
    pairs: (pairs: readonly Pair[]) => {
      pairs.forEach(([label, value]) => {
        const lines = wrap(value, CONTENT_WIDTH - LABEL_WIDTH);
        ensure(LINE * lines.length);
        style(10, 'normal', MUTED);
        pdf.text(label, MARGIN, y);
        style(10, 'normal', INK);
        lines.forEach((line, index) => pdf.text(line, MARGIN + LABEL_WIDTH, y + index * LINE));
        y += LINE * lines.length;
      });
    },
    bullets: (lines: readonly string[]) => lines.forEach((line) => paragraph(`•  ${line}`)),
    paragraph,
    /** A table whose header row is repeated at the top of every page it runs onto. */
    table: (columns: readonly Column[], rows: readonly (readonly string[])[]) => {
      const titles = columns.map(({ title }) => title);
      ensure(LINE * 2);
      tableRow(columns, titles, true);
      rows.forEach((row) => {
        if (ensure(LINE)) tableRow(columns, titles, true);
        tableRow(columns, row, false);
      });
    },
    gap: () => {
      y += 2;
    },
    footers: (text: (page: number, pages: number) => string) => {
      const pages = pdf.getNumberOfPages();
      for (let page = 1; page <= pages; page += 1) {
        pdf.setPage(page);
        style(8, 'normal', MUTED);
        pdf.text(text(page, pages), PAGE_WIDTH / 2, PAGE_HEIGHT - 10, { align: 'center' });
      }
    },
  };
};

type Writer = ReturnType<typeof writer>;

const runPairs = (t: Translate, totals: RunTotals, keys: { answered: MessageKey; correct: MessageKey; best: MessageKey }): Pair[] => [
  [t(keys.answered), String(totals.answered)],
  [t(keys.correct), String(totals.correct)],
  [t(keys.best), String(totals.best)],
];

const profileSection = (w: Writer, report: DataReport, t: Translate, language: Language) => {
  const { profile } = report;
  const or = (value: string | null) => value ?? t('report.notSet');
  w.heading(t('report.profile'));
  w.pairs([
    [t('profile.email'), profile.email],
    [t('report.firstName'), or(profile.firstName)],
    [t('report.lastName'), or(profile.lastName)],
    [t('identity.nickname'), or(profile.nickname)],
    [t('role.title'), profile.role ? t(`role.${profile.role}`) : t('report.notSet')],
    [t('report.level'), profile.level ? t(`level.${profile.level}`) : t('report.notSet')],
    [t('profile.language'), or(LANGUAGES.find(({ value }) => value === profile.language)?.label ?? null)],
    [t('report.memberSince'), profile.memberSince ? reportDate(profile.memberSince, language) : t('report.notSet')],
    [t('report.leaderboards'), t(profile.showOnLeaderboards ? 'report.shown' : 'report.hidden')],
  ]);
};

const statsSection = (w: Writer, report: DataReport, t: Translate) => {
  const { records } = report;
  w.heading(t('myStats.title'));
  w.subheading(t('game.word-builder.title'));
  w.pairs([
    [t('myStats.rounds'), String(records.rounds)],
    [t('myStats.wordsFound'), String(records.wordsFound)],
    [t('report.dailyAttempts'), String(report.dailyAttempts)],
    [t('report.collectedWords'), String(report.collectedWords)],
    [t('duels.title'), String(report.duels)],
  ]);
  w.bullets(records.bestWords.map(({ minutes, words }) => t('myStats.bestWords', { minutes, words })));
  w.subheading(t('game.typing-speed-test.title'));
  w.pairs([
    [t('myStats.tests'), String(records.tests)],
    [t('report.averageAccuracy'), report.accuracy === null ? t('report.notSet') : t('report.percent', { value: report.accuracy })],
  ]);
  w.bullets(records.bestWpm.map(({ seconds, wpm }) => t('myStats.bestWpm', { seconds, wpm })));
  w.subheading(t('game.english-traps.title'));
  w.pairs(runPairs(t, report.traps, { answered: 'traps.answered', correct: 'traps.accuracy', best: 'traps.best' }));
  w.subheading(t('game.grammar-quiz.title'));
  w.pairs(runPairs(t, report.grammar, { answered: 'grammar.answered', correct: 'grammar.accuracy', best: 'grammar.best' }));
  w.subheading(t('game.sentence-builder.title'));
  w.pairs([
    [t('sentences.solved'), String(report.sentences.solved)],
    [t('sentences.firstTry'), String(report.sentences.firstTry)],
    [t('sentences.best'), String(report.sentences.best)],
  ]);
  w.subheading(t('game.memory-match.title'));
  w.pairs([
    [t('report.memoryBoards'), String(report.memory.boards)],
    [t('report.memoryFastest'), report.memory.fastestMs === null ? t('report.notSet') : t('report.seconds', { value: (report.memory.fastestMs / 1000).toFixed(1) })],
  ]);
  w.subheading(t('game.picture-match.title'));
  w.pairs([
    [t('report.pictureRounds'), String(report.pictures.rounds)],
    [t('report.picturePerfect'), String(report.pictures.perfect)],
  ]);
  w.subheading(t('game.word-dice.title'));
  w.pairs([
    [t('report.diceRounds'), String(report.dice.rounds)],
    [t('report.diceBest'), String(report.dice.best)],
    [t('report.diceWords'), String(report.dice.words)],
  ]);
  w.subheading(t('game.swipe-cards.title'));
  w.pairs([
    [t('report.swipeRounds'), String(report.swipe.rounds)],
    [t('report.swipeBest'), String(report.swipe.best)],
    [t('report.swipeCorrect'), String(report.swipe.correct)],
  ]);
  w.subheading(t('game.guess-the-word.title'));
  w.pairs([
    [t('report.guessRounds'), String(report.guess.rounds)],
    [t('report.guessSolved'), String(report.guess.solved)],
    [t('report.guessDaily'), String(report.guess.daily)],
  ]);
  w.subheading(t('game.listen-and-type.title'));
  w.pairs([
    [t('report.listenRounds'), String(report.listen.rounds)],
    [t('report.listenRight'), String(report.listen.right)],
  ]);
  w.subheading(t('game.phrasal-verbs.title'));
  w.pairs([
    [t('report.phrasalRounds'), String(report.phrasal.rounds)],
    [t('report.phrasalRight'), String(report.phrasal.right)],
  ]);
  w.subheading(t('game.irregular-verbs.title'));
  w.pairs([
    [t('report.irregularRounds'), String(report.irregular.rounds)],
    [t('report.irregularRight'), String(report.irregular.right)],
  ]);
  w.subheading(t('game.word-groups.title'));
  w.pairs([
    [t('report.groupRounds'), String(report.groups.rounds)],
    [t('report.groupSolved'), String(report.groups.solved)],
    [t('report.groupFound'), String(report.groups.found)],
  ]);
  w.subheading(t('game.tense-detective.title'));
  w.pairs([
    [t('report.tenseRounds'), String(report.tense.rounds)],
    [t('report.tenseSolved'), String(report.tense.solved)],
  ]);
  w.subheading(t('game.verb-shuffle.title'));
  w.pairs([
    [t('report.verbRounds'), String(report.verbs.rounds)],
    [t('report.verbRight'), String(report.verbs.right)],
  ]);
  w.subheading(t('game.my-mistakes.title'));
  w.pairs([
    [t('report.mistakeRounds'), String(report.mistakes.rounds)],
    [t('report.mistakesFixed'), String(report.mistakes.fixed)],
    [t('report.mistakesLeft'), String(report.mistakes.left)],
  ]);
};

const tablesSection = (w: Writer, report: DataReport, t: Translate, language: Language) => {
  const date = (iso: string) => reportDate(iso, language);
  w.heading(t('report.recentTests', { count: report.recentTests.length }));
  if (report.recentTests.length === 0) w.paragraph(t('report.none'), MUTED);
  else
    w.table(
      [
        { title: t('report.date'), width: 46 },
        { title: t('report.time'), width: 30, align: 'right' },
        { title: t('report.wpm'), width: 30, align: 'right' },
        { title: t('report.accuracy'), width: 34, align: 'right' },
        { title: t('report.mistakes'), width: 34, align: 'right' },
      ],
      report.recentTests.map((test) => [
        date(test.playedAt),
        t('report.seconds', { value: test.durationS }),
        String(test.wpm),
        t('report.percent', { value: test.accuracy }),
        String(test.mistakes),
      ]),
    );

  w.heading(t('report.recentRounds', { count: report.recentRounds.length }));
  if (report.recentRounds.length === 0) w.paragraph(t('report.none'), MUTED);
  else
    w.table(
      [
        { title: t('report.date'), width: 46 },
        { title: t('report.word'), width: 58 },
        { title: t('report.time'), width: 30, align: 'right' },
        { title: t('myStats.wordsFound'), width: 40, align: 'right' },
      ],
      report.recentRounds.map((round) => [
        date(round.playedAt),
        round.bigWord.toUpperCase(),
        t('report.minutes', { value: round.durationMinutes }),
        String(round.foundWords.length),
      ]),
    );

  if (report.leagueWeeks.length === 0) return;
  w.heading(t('leagueHistory.title'));
  w.table(
    [
      { title: t('report.week'), width: 46 },
      { title: t('report.league'), width: 40 },
      { title: t('report.place'), width: 26, align: 'right' },
      { title: t('report.points'), width: 28, align: 'right' },
      { title: '', width: 34 },
    ],
    report.leagueWeeks.map((week) => [
      date(week.week),
      t(TIER_KEYS[week.tier]),
      String(week.place),
      String(week.points),
      t(`leagueHistory.${week.move}`),
    ]),
  );
};

/** The person's report as a PDF: profile, statistics, latest results, league weeks and saved words, in the interface language. */
export const makeReportPdf = async (report: DataReport, t: Translate, language: Language): Promise<Blob> => {
  const { Pdf, regular, bold } = await loadParts();
  const pdf = new Pdf({ unit: 'mm', format: 'a4' });
  pdf.addFileToVFS('NotoSans-Regular.ttf', regular);
  pdf.addFont('NotoSans-Regular.ttf', FAMILY, 'normal');
  pdf.addFileToVFS('NotoSans-Bold.ttf', bold);
  pdf.addFont('NotoSans-Bold.ttf', FAMILY, 'bold');
  pdf.setProperties({ title: `Sokeeable: ${t('report.title')}`, creator: 'Sokeeable' });

  const w = writer(pdf);
  w.title('Sokeeable', t('report.title'), t('report.made', { date: reportDate(report.exportedAt, language) }));
  profileSection(w, report, t, language);
  statsSection(w, report, t);
  tablesSection(w, report, t, language);
  w.heading(t('report.savedWords', { count: report.savedWords.length }));
  w.paragraph(report.savedWords.length === 0 ? t('report.none') : report.savedWords.join(', '), report.savedWords.length === 0 ? MUTED : INK);
  w.gap();
  w.paragraph(t('report.fullData'), MUTED);
  w.footers((page, pages) => t('report.page', { page, pages }));
  return pdf.output('blob');
};
