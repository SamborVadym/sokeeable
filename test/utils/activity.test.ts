import { activityDays, activityLevel, activityWeeks, dailyProgress, dayKey, monthStarts, personalRecords, playedOnly, speedChart } from '../../src/utils/activity';
import { ROUND, TEST } from '../mocks/results';

const at = (day: string, hour = 12) => ({ playedAt: new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).toISOString() });
const NOW = new Date('2026-12-16T15:00:00');

describe('activity', () => {
  it('keeps only rounds with a word and tests with a key pressed, even only wrong keys', () => {
    const empty = { ...ROUND, foundWords: [] };
    const blank = { ...TEST, wpm: 0, rawWpm: 0, mistakes: 0 };
    const wrongOnly = { ...TEST, wpm: 0, rawWpm: 0, mistakes: 7 };
    expect(playedOnly([ROUND, empty], [TEST, blank, wrongOnly])).toEqual({ rounds: [ROUND], tests: [TEST, wrongOnly] });
  });

  it('names local days', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('counts the streak up to today, or up to yesterday until today ends', () => {
    expect(dailyProgress([at('2026-12-16'), at('2026-12-16', 9), at('2026-12-15'), at('2026-12-13')], NOW, 3)).toEqual({
      streak: 2,
      today: 2,
      goal: 3,
      playedToday: true,
    });
    expect(dailyProgress([at('2026-12-15'), at('2026-12-14')], NOW, 3)).toMatchObject({ streak: 2, today: 0, playedToday: false });
    expect(dailyProgress([at('2026-12-13')], NOW, 3).streak).toBe(0);
  });

  it('lays out whole weeks from Monday, up to this week', () => {
    const days = activityDays([at('2026-12-16'), at('2026-12-16'), at('2026-12-07')], NOW, 2);
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ day: '2026-12-07', count: 1, future: false });
    expect(days.find(({ day }) => day === '2026-12-16')).toEqual({ day: '2026-12-16', count: 2, future: false });
    expect(days.at(-1)).toEqual({ day: '2026-12-20', count: 0, future: true });
    expect(activityWeeks(days).map((week) => week.days.map(({ day }) => day.slice(8)))).toEqual([
      ['07', '08', '09', '10', '11', '12', '13'],
      ['14', '15', '16', '17', '18', '19', '20'],
    ]);
  });

  it('finds the records per round and test length', () => {
    const records = personalRecords(
      [ROUND, { ...ROUND, foundWords: ['rot', 'tub', 'blue'] }, { ...ROUND, durationMinutes: 1, foundWords: ['rot'] }],
      [TEST, { ...TEST, wpm: 60 }, { ...TEST, durationS: 30, wpm: 70 }],
    );
    expect(records).toEqual({
      rounds: 3,
      tests: 3,
      wordsFound: 6,
      bestWords: [
        { minutes: 3, words: 3 },
        { minutes: 1, words: 1 },
      ],
      bestWpm: [
        { seconds: 60, wpm: 60 },
        { seconds: 30, wpm: 70 },
      ],
      games: [
        { game: 'word-builder', count: 3 },
        { game: 'typing-speed-test', count: 3 },
      ],
      memoryFastestMs: null,
      diceBest: null,
    });
    expect(personalRecords([], [TEST]).games).toEqual([{ game: 'typing-speed-test', count: 1 }]);
  });

  it('shades a day by how much was played, up to four results', () => {
    expect([0, 1, 3, 4, 9].map(activityLevel)).toEqual([0, 1, 3, 4, 4]);
  });

  it('names the months above the weeks that start them, and the first week only when there is room', () => {
    const weeks = activityWeeks(activityDays([], NOW, 12));
    expect(weeks[0]?.start).toBe('2026-09-28');
    expect(monthStarts(weeks)).toEqual([1, 5, 10]);
    const late = activityWeeks(activityDays([], new Date('2026-12-30T12:00:00'), 12));
    expect(late[0]?.start).toBe('2026-10-12');
    expect(monthStarts(late)).toEqual([0, 3, 8]);
    expect(monthStarts(activityWeeks(activityDays([], NOW, 1)))).toEqual([0]);
  });

  it('draws the last tests oldest first on a scale rounded to ten', () => {
    const tests = [
      { ...TEST, playedAt: '2026-12-15T10:00:00Z', wpm: 42 },
      { ...TEST, playedAt: '2026-12-14T10:00:00Z', wpm: 30 },
      { ...TEST, playedAt: '2026-12-16T10:00:00Z', wpm: 51 },
    ];
    const first = { x: 0, y: 100, wpm: 30, playedAt: '2026-12-14T10:00:00Z' };
    const latest = { x: 100, y: 30, wpm: 51, playedAt: '2026-12-16T10:00:00Z' };
    expect(speedChart(tests)).toEqual({
      points: [first, { x: 50, y: 60, wpm: 42, playedAt: '2026-12-15T10:00:00Z' }, latest],
      first,
      latest,
      scale: [60, 45, 30],
      best: 51,
      average: 41,
    });
    expect(speedChart(tests, 2)?.points.map(({ wpm }) => wpm)).toEqual([42, 51]);
    expect(speedChart([{ ...TEST, wpm: 40 }, { ...TEST, wpm: 40 }])?.scale).toEqual([50, 45, 40]);
    expect(speedChart([TEST])).toBeNull();
  });
});
