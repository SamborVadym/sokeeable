import type { DataExport } from '../../src/types/accountData';
import { buildReport, RECENT_LIMIT, reportDate, reportFileName } from '../../src/utils/dataReport';

const EMPTY: DataExport = {
  exportedAt: '2026-12-19T08:00:00.000Z',
  email: 'olena@example.com',
  profile: null,
  wordBuilderRounds: [],
  typingTests: [],
  savedWords: [],
  challengeSessions: [],
  collectedWords: [],
  duels: [],
  leagueWeeks: [],
  leagueResults: [],
  trapsRuns: [],
  grammarRuns: [],
  sentenceRuns: [],
  sentenceAnswers: [],
  memoryRuns: [],
  memoryDuels: [],
  pictureRuns: [],
  diceRuns: [],
  diceDuels: [],
  swipeRuns: [],
  swipeDuels: [],
  guessRuns: [],
  listenRuns: [],
  phrasalRuns: [],
  irregularRuns: [],
  groupRuns: [],
  tenseRuns: [],
  verbRuns: [],
  mistakes: [],
  mistakeRuns: [],
  classGames: [],
  classTurns: [],
  timeAway: [],
  bugReports: [],
  pushDevices: [],
};

const test = (index: number, accuracy = 95) => ({
  client_id: `t${index}`,
  played_at: new Date(Date.UTC(2026, 11, 1, 10, index)).toISOString(),
  duration_s: 60,
  variant: 'paragraphs',
  stop_on_error: true,
  wpm: 40 + index,
  raw_wpm: 45,
  accuracy,
  mistakes: 1,
});

describe('the data report', () => {
  it('reads the profile, with null for anything not set', () => {
    const report = buildReport({
      ...EMPTY,
      profile: {
        first_name: 'Olena',
        last_name: ' ',
        nickname: 'olena_k',
        role: 'teacher',
        english_level: 'advanced',
        ui_language: 'en',
        created_at: '2026-12-15T10:00:00Z',
        show_on_leaderboards: false,
      },
    });
    expect(report.profile).toEqual({
      email: 'olena@example.com',
      firstName: 'Olena',
      lastName: null,
      nickname: 'olena_k',
      role: 'teacher',
      level: 'advanced',
      language: 'en',
      memberSince: '2026-12-15T10:00:00Z',
      showOnLeaderboards: false,
    });
    expect(buildReport({ ...EMPTY, profile: { role: 'admin', english_level: 'fluent' } }).profile).toMatchObject({
      role: null,
      level: null,
      language: null,
      memberSince: null,
      showOnLeaderboards: true,
    });
  });

  it('is empty for a new account', () => {
    const report = buildReport(EMPTY);
    expect(report.accuracy).toBeNull();
    expect(report.records).toMatchObject({ rounds: 0, tests: 0, wordsFound: 0, bestWords: [], bestWpm: [] });
    expect(report.traps).toEqual({ answered: 0, correct: 0, best: 0 });
    expect(report.sentences).toEqual({ solved: 0, firstTry: 0, best: 0 });
    expect(report.memory).toEqual({ boards: 0, fastestMs: null });
    expect(report.pictures).toEqual({ rounds: 0, perfect: 0 });
    expect(report.dice).toEqual({ rounds: 0, best: 0, words: 0 });
    expect(report.swipe).toEqual({ rounds: 0, best: 0, correct: 0 });
    expect(report.guess).toEqual({ rounds: 0, solved: 0, daily: 0 });
    expect(report.listen).toEqual({ rounds: 0, right: 0 });
    expect(report.phrasal).toEqual({ rounds: 0, right: 0 });
    expect(report.irregular).toEqual({ rounds: 0, right: 0 });
    expect(report.groups).toEqual({ rounds: 0, solved: 0, found: 0 });
    expect(report.tense).toEqual({ rounds: 0, solved: 0 });
    expect(report.verbs).toEqual({ rounds: 0, right: 0 });
    expect(report.mistakes).toEqual({ rounds: 0, fixed: 0, left: 0 });
    expect(report.recentTests).toEqual([]);
    expect(report.leagueWeeks).toEqual([]);
    expect(report.savedWords).toEqual([]);
  });

  it('adds up results, lists the latest first and sorts saved words, skipping rows it can’t read', () => {
    const tests = Array.from({ length: RECENT_LIMIT + 5 }, (_, index) => test(index, index % 2 === 0 ? 90 : 100));
    const report = buildReport({
      ...EMPTY,
      typingTests: [...tests, 'junk'],
      wordBuilderRounds: [
        { client_id: 'r1', played_at: '2026-12-01T10:00:00Z', duration_minutes: 3, big_word: 'garden', found_words: ['den', 'era'] },
        { client_id: 'r2', played_at: '2026-12-02T10:00:00Z', duration_minutes: 3, big_word: 'planet', found_words: ['ant'] },
        { nothing: true },
      ],
      savedWords: [{ word: 'zebra' }, { word: 'apple' }, { word: 5 }, null],
      challengeSessions: [{}, {}],
      collectedWords: [{}, {}, {}],
      duels: [{}],
      leagueResults: [
        { week: '2026-12-07', tier: 0, place: 3, points: 420, move: 'up' },
        { week: '2026-12-14', tier: 1, place: 12, points: 260, move: 'stay' },
        { week: '2026-11-30', tier: 9 },
      ],
      trapsRuns: [{ answered: 10, correct: 8, best: 5 }, { answered: '4', correct: 4, best: 7 }, { answered: -1, correct: 'x' }],
      grammarRuns: [{ answered: 3, correct: 2, best: 2 }],
      sentenceRuns: [{ solved: 6, correct: 4, best: 3 }, { solved: 2, correct: 2, best: 5 }],
      memoryRuns: [
        { ms: 41000, paced: true, duel: false },
        { ms: 32000, paced: true, duel: false },
        { ms: 20000, paced: true, duel: true },
        { ms: 3000, paced: false, duel: false },
        { ms: null, paced: false, duel: false },
        'junk',
      ],
      pictureRuns: [
        { finished_at: '2026-12-19T10:00:00Z', correct: 10 },
        { finished_at: '2026-12-19T10:05:00Z', correct: 7 },
        { finished_at: null, correct: 3 },
        'junk',
      ],
      diceRuns: [
        { score: 14, found: ['cat', 'seat', 'stone'], duel: false, ended: false },
        { score: 30, found: ['a', 'b'], duel: true, ended: false },
        { score: 20, found: ['tea'], duel: false, ended: true },
        { score: 'x', found: null },
        'junk',
      ],
      swipeRuns: [
        { correct: 21, wrong: 2, duel: false, ended: false, paced: true },
        { correct: 40, wrong: 0, duel: true, ended: false, paced: true },
        { correct: 30, wrong: 0, duel: false, ended: false, paced: false },
        { correct: 5, wrong: 1, duel: false, ended: true, paced: true },
        'junk',
      ],
      guessRuns: [
        { finished_at: '2026-12-23T10:00:00Z', solved: true, daily: '2026-12-23', ended: false },
        { finished_at: '2026-12-23T11:00:00Z', solved: true, daily: null, ended: false },
        { finished_at: '2026-12-23T12:00:00Z', solved: false, daily: null, ended: false },
        { finished_at: '2026-12-23T13:00:00Z', solved: false, daily: null, ended: true },
        { finished_at: null, solved: false, daily: null, ended: false },
        'junk',
      ],
      listenRuns: [
        { finished_at: '2026-12-23T10:00:00Z', marks: 'rrrrrrrrrr', ended: false },
        { finished_at: '2026-12-23T11:00:00Z', marks: 'rcwwrrrrrw', ended: false },
        { finished_at: '2026-12-23T12:00:00Z', marks: 'rr', ended: true },
        { finished_at: null, marks: 'r', ended: false },
        { finished_at: '2026-12-23T13:00:00Z', ended: false },
        'junk',
      ],
      phrasalRuns: [
        { finished_at: '2026-12-25T10:00:00Z', marks: 'rrrrrrrrrr', ended: false },
        { finished_at: '2026-12-25T11:00:00Z', marks: 'rwwwrrrrrw', ended: false },
        { finished_at: '2026-12-25T12:00:00Z', marks: 'rr', ended: true },
        { finished_at: null, marks: 'r', ended: false },
        { finished_at: '2026-12-25T13:00:00Z', ended: false },
        'junk',
      ],
      irregularRuns: [
        { finished_at: '2026-12-25T10:00:00Z', marks: 'rrrrrrrrrr', ended: false },
        { finished_at: '2026-12-25T11:00:00Z', marks: 'rhwtrrrrrw', ended: false },
        { finished_at: '2026-12-25T12:00:00Z', marks: 'rr', ended: true },
        { finished_at: null, marks: 'r', ended: false },
        { finished_at: '2026-12-25T13:00:00Z', ended: false },
        'junk',
      ],
      groupRuns: [
        { finished_at: '2026-12-25T10:00:00Z', size: 4, found: [0, 1, 2, 3], ended: false },
        { finished_at: '2026-12-25T11:00:00Z', size: 3, found: [0], ended: false },
        { finished_at: '2026-12-25T12:00:00Z', size: 4, found: [0, 1], ended: true },
        { finished_at: null, size: 4, found: [], ended: false },
        { finished_at: '2026-12-25T13:00:00Z', size: 3, ended: false },
        'junk',
      ],
      tenseRuns: [
        { finished_at: '2026-12-31T10:00:00Z', marks: 'rrhwrrrrrr', ended: false },
        { finished_at: '2026-12-31T11:00:00Z', marks: 'rr', ended: true },
        { finished_at: null, marks: 'r', ended: false },
        { finished_at: '2026-12-31T12:00:00Z', ended: false },
        'junk',
      ],
      verbRuns: [
        { finished_at: '2026-12-31T10:00:00Z', marks: 'rrwrrrrrrwwrrrr', ended: false },
        { finished_at: '2026-12-31T11:00:00Z', marks: 'rrr', ended: true },
        { finished_at: null, marks: 'rrr', ended: false },
        { finished_at: '2026-12-31T12:00:00Z', ended: false },
        'junk',
      ],
      mistakes: [{ game: 'grammar-quiz' }, { game: 'sentence-builder' }],
      mistakeRuns: [
        { finished_at: '2026-12-24T10:00:00Z', marks: 'rrrwr', ended: false },
        { finished_at: '2026-12-24T11:00:00Z', marks: 'rr', ended: true },
        { finished_at: null, marks: 'r', ended: false },
        { finished_at: '2026-12-24T12:00:00Z', ended: false },
        'junk',
      ],
    });
    expect(report.records.tests).toBe(RECENT_LIMIT + 5);
    expect(report.records.wordsFound).toBe(3);
    expect(report.accuracy).toBe(95);
    expect(report.recentTests).toHaveLength(RECENT_LIMIT);
    expect(report.recentTests[0]?.clientId).toBe(`t${RECENT_LIMIT + 4}`);
    expect(report.recentRounds.map(({ clientId }) => clientId)).toEqual(['r2', 'r1']);
    expect(report.savedWords).toEqual(['apple', 'zebra']);
    expect(report.dailyAttempts).toBe(2);
    expect(report.collectedWords).toBe(3);
    expect(report.duels).toBe(1);
    expect(report.leagueWeeks.map(({ week }) => week)).toEqual(['2026-12-14', '2026-12-07']);
    expect(report.traps).toEqual({ answered: 14, correct: 12, best: 7 });
    expect(report.grammar).toEqual({ answered: 3, correct: 2, best: 2 });
    expect(report.sentences).toEqual({ solved: 8, firstTry: 6, best: 5 });
    // Duel turns and boards too fast to count are cleared boards, but not the fastest counted one.
    expect(report.memory).toEqual({ boards: 4, fastestMs: 32000 });
    // A round left unfinished is not a round played.
    expect(report.pictures).toEqual({ rounds: 2, perfect: 1 });
    // Duel turns and ended rounds are played rounds and their words count, but not toward the best score.
    expect(report.dice).toEqual({ rounds: 4, best: 14, words: 6 });
    // Duel turns, rounds too fast to count and ended rounds are rounds played, but not toward the best.
    expect(report.swipe).toEqual({ rounds: 4, best: 21, correct: 96 });
    // Rounds left early or still on are not rounds played.
    expect(report.guess).toEqual({ rounds: 3, solved: 2, daily: 1 });
    // Rounds left early or still on are not rounds played; right answers with a clue count as right.
    expect(report.listen).toEqual({ rounds: 3, right: 17 });
    // Phrasal Verbs: rounds left early or still on are not rounds played.
    expect(report.phrasal).toEqual({ rounds: 3, right: 16 });
    expect(report.irregular).toEqual({ rounds: 3, right: 16 });
    // Word Groups: rounds left early or still on are not rounds played; a puzzle is solved when every group is found.
    expect(report.groups).toEqual({ rounds: 3, solved: 1, found: 5 });
    // Tense Detective: rounds left early or still on are not rounds played; half marks ('h') are not solved.
    expect(report.tense).toEqual({ rounds: 2, solved: 8 });
    expect(report.verbs).toEqual({ rounds: 2, right: 12 });
    // My mistakes: rounds played to the end, the mistakes put right in them, and the ones still to put right.
    expect(report.mistakes).toEqual({ rounds: 2, fixed: 4, left: 2 });
  });

  it('names the file after the day', () => {
    expect(reportFileName(new Date('2026-12-19T08:00:00Z'))).toBe('sokeeable-report-2026-12-19.pdf');
  });

  it('prints days in the interface language, a bare day as that calendar day', () => {
    expect(reportDate('2026-12-19T12:00:00Z', 'en')).toBe('19 Dec 2026');
    expect(reportDate('2026-12-19T12:00:00Z', 'uk')).toMatch(/^19 груд\. 2026/);
    expect(reportDate('2026-12-14', 'en')).toBe('14 Dec 2026');
    expect(reportDate('not a date', 'en')).toBe('not a date');
  });
});
