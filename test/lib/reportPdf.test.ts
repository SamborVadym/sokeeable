import type { jsPDF as JsPdf } from 'jspdf';
import { makeReportPdf } from '../../src/lib/reportPdf';
import type { DataReport } from '../../src/types/accountData';
import { translator } from '../../src/utils/i18n';

const mockTexts: string[] = [];
const mockPages = { added: 0 };

/** The real jsPDF, with every printed text and new page recorded. */
jest.mock('jspdf', () => {
  const actual = jest.requireActual<{ jsPDF: typeof JsPdf }>('jspdf');
  return {
    jsPDF: jest.fn((...args: ConstructorParameters<typeof actual.jsPDF>) => {
      const pdf = new actual.jsPDF(...args);
      const text = pdf.text.bind(pdf);
      const addPage = pdf.addPage.bind(pdf);
      pdf.text = ((value: string, ...rest: unknown[]) => {
        mockTexts.push(value);
        return (text as (...all: unknown[]) => typeof pdf)(value, ...rest);
      }) as typeof pdf.text;
      pdf.addPage = ((...rest: Parameters<typeof pdf.addPage>) => {
        mockPages.added += 1;
        return addPage(...rest);
      }) as typeof pdf.addPage;
      return pdf;
    }),
  };
});

const EMPTY: DataReport = {
  exportedAt: '2026-12-19T08:00:00.000Z',
  profile: {
    email: 'olena@example.com',
    firstName: null,
    lastName: null,
    nickname: null,
    role: null,
    level: null,
    language: null,
    memberSince: null,
    showOnLeaderboards: false,
  },
  records: { rounds: 0, tests: 0, wordsFound: 0, bestWords: [], bestWpm: [], games: [], memoryFastestMs: null, diceBest: null },
  accuracy: null,
  dailyAttempts: 0,
  collectedWords: 0,
  duels: 0,
  traps: { answered: 0, correct: 0, best: 0 },
  grammar: { answered: 0, correct: 0, best: 0 },
  sentences: { solved: 0, firstTry: 0, best: 0 },
  memory: { boards: 0, fastestMs: null },
  pictures: { rounds: 0, perfect: 0 },
  dice: { rounds: 0, best: 0, words: 0 },
  swipe: { rounds: 0, best: 0, correct: 0 },
  guess: { rounds: 0, solved: 0, daily: 0 },
  listen: { rounds: 0, right: 0 },
  phrasal: { rounds: 0, right: 0 },
  irregular: { rounds: 0, right: 0 },
  groups: { rounds: 0, solved: 0, found: 0 },
  tense: { rounds: 0, solved: 0 },
  verbs: { rounds: 0, right: 0 },
  mistakes: { rounds: 0, fixed: 0, left: 0 },
  recentTests: [],
  recentRounds: [],
  leagueWeeks: [],
  savedWords: [],
};

const FULL: DataReport = {
  ...EMPTY,
  memory: { boards: 4, fastestMs: 31_250 },
  pictures: { rounds: 6, perfect: 2 },
  dice: { rounds: 9, best: 37, words: 120 },
  swipe: { rounds: 5, best: 31, correct: 140 },
  guess: { rounds: 8, solved: 6, daily: 3 },
  listen: { rounds: 4, right: 31 },
  phrasal: { rounds: 7, right: 58 },
  irregular: { rounds: 2, right: 15 },
  groups: { rounds: 5, solved: 3, found: 17 },
  tense: { rounds: 4, solved: 31 },
  verbs: { rounds: 3, right: 40 },
  mistakes: { rounds: 3, fixed: 22, left: 5 },
  profile: {
    email: 'olena@example.com',
    firstName: 'Olena',
    lastName: 'Koval',
    nickname: 'olena_k',
    role: 'student',
    level: 'intermediate',
    language: 'uk',
    memberSince: '2026-12-15T10:00:00Z',
    showOnLeaderboards: true,
  },
  records: { rounds: 30, tests: 40, wordsFound: 120, bestWords: [{ minutes: 3, words: 14 }], bestWpm: [{ seconds: 60, wpm: 72 }], games: [], memoryFastestMs: null, diceBest: null },
  accuracy: 96,
  recentTests: Array.from({ length: 30 }, (_, index) => ({
    clientId: `t${index}`,
    playedAt: '2026-12-18T10:00:00Z',
    durationS: 60,
    variant: 'paragraphs',
    stopOnError: true,
    wpm: 50 + index,
    rawWpm: 55,
    accuracy: 97,
    mistakes: 2,
  })),
  recentRounds: Array.from({ length: 30 }, (_, index) => ({
    clientId: `r${index}`,
    playedAt: '2026-12-18T10:00:00Z',
    durationMinutes: 3,
    minWordLength: 3,
    bigWord: 'garden',
    dailyDate: null,
    foundWords: ['den'],
    missedCount: 0,
  })),
  leagueWeeks: [{ week: '2026-12-14', tier: 1, place: 4, points: 310, move: 'up' }],
  savedWords: ['apple', 'garden'],
};

const read = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

describe('the PDF report', () => {
  beforeEach(() => {
    mockTexts.length = 0;
    mockPages.added = 0;
  });

  it('prints a new account in English, with "nothing yet" for each list', async () => {
    const blob = await makeReportPdf(EMPTY, translator('en'), 'en');
    expect(blob.type).toBe('application/pdf');
    expect((await read(blob)).startsWith('%PDF-')).toBe(true);
    expect(mockTexts).toEqual(expect.arrayContaining(['Sokeeable', 'Your data report', 'Made on 19 Dec 2026', 'No (hidden)', 'Latest typing tests (0)', 'Saved words (0)', 'Sokeeable · page 1 of 3']));
    expect(mockTexts.filter((text) => text === 'Nothing yet.')).toHaveLength(3);
    expect(mockTexts).not.toContain('Weekly leagues');
  });

  it('prints everything in Ukrainian over several pages, repeating a table’s header on a new page', async () => {
    await makeReportPdf(FULL, translator('uk'), 'uk');
    expect(mockPages.added).toBeGreaterThan(0);
    expect(mockTexts).toEqual(
      expect.arrayContaining(['Звіт про твої дані', 'Olena', 'Хочу навчатися', 'Середній (B1)', 'Українська', 'Так', 'GARDEN', 'Срібло', 'Підвищення', 'apple, garden', '96%', 'Memory Match', '31.3 с', 'Picture Match', 'Раундів з усіма десятьма зірками', 'Word Dice', 'Знайдено слів', '37', 'Guess the Word', 'Знайдено слів дня', 'Phrasal Verbs', 'Пропусків заповнено правильно', '58']),
    );
    expect(mockTexts.filter((text) => text === 'Дата').length).toBeGreaterThan(2);
    expect(mockTexts.at(-1)).toMatch(/^Sokeeable · сторінка \d з \d$/);
  });

  it('reports a library that cannot be loaded as a ReportLoadError', async () => {
    jest.resetModules();
    jest.doMock('jspdf', () => {
      throw new Error('chunk 404');
    });
    const fresh = await import('../../src/lib/reportPdf');
    await expect(fresh.makeReportPdf(EMPTY, translator('en'), 'en')).rejects.toBeInstanceOf(fresh.ReportLoadError);
    jest.dontMock('jspdf');
  });
});
