import {
  advanceStreak,
  dailyStatus,
  dailyWord,
  dateKey,
  EMPTY_STREAK,
  previousDay,
  readStreak,
  recordDaily,
  streakCalendar,
  CALENDAR_WEEKS,
} from '../../../../src/games/word-builder/utils/daily';

const words = ['absolute', 'bedroom', 'calendar', 'children', 'computer'];

describe('dateKey and previousDay', () => {
  it('uses the local calendar day', () => {
    expect(dateKey(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
  });
  it('goes back across months and years', () => {
    expect(previousDay('2026-12-14')).toBe('2026-12-13');
    expect(previousDay('2026-03-01')).toBe('2026-02-28');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
  });
});

describe('dailyWord', () => {
  it('is the same word all day and for everyone', () => {
    expect(dailyWord('2026-12-14', words)).toBe(dailyWord('2026-12-14', [...words]));
    expect(words).toContain(dailyWord('2026-12-14', words));
  });
  it('changes from day to day', () => {
    const month = Array.from({ length: 31 }, (_, i) => dailyWord(`2026-12-${String(i + 1).padStart(2, '0')}`, words));
    expect(new Set(month).size).toBe(words.length);
  });
  it('needs words', () => {
    expect(() => dailyWord('2026-12-14', [])).toThrow('empty');
  });
});

describe('streak', () => {
  it('starts at one, grows on the next day, starts over after a gap', () => {
    const first = advanceStreak(EMPTY_STREAK, '2026-12-13');
    expect(first).toEqual({ lastDate: '2026-12-13', streak: 1, days: ['2026-12-13'] });
    expect(advanceStreak(first, '2026-12-13')).toEqual(first);
    const second = advanceStreak(first, '2026-12-14');
    expect(second).toEqual({ lastDate: '2026-12-14', streak: 2, days: ['2026-12-13', '2026-12-14'] });
    expect(advanceStreak(second, '2026-12-16')).toEqual({ lastDate: '2026-12-16', streak: 1, days: ['2026-12-13', '2026-12-14', '2026-12-16'] });
  });

  it('shows a streak only while yesterday or today was played', () => {
    const streak = { lastDate: '2026-12-13', streak: 4, days: ['2026-12-13'] };
    expect(dailyStatus(streak, '2026-12-13')).toMatchObject({ streak: 4, playedToday: true });
    expect(dailyStatus(streak, '2026-12-14')).toMatchObject({ streak: 4, playedToday: false });
    expect(dailyStatus(streak, '2026-12-15')).toMatchObject({ streak: 0, playedToday: false });
    expect(dailyStatus(EMPTY_STREAK, '2026-12-15')).toMatchObject({ streak: 0, playedToday: false });
    expect(dailyStatus(streak, '2026-12-15').calendar.filter((day) => day.played).map((day) => day.date)).toEqual(['2026-12-13']);
  });

  it('is kept in sessionStorage', () => {
    expect(readStreak()).toEqual(EMPTY_STREAK);
    recordDaily('2026-12-13');
    expect(recordDaily('2026-12-14')).toMatchObject({ lastDate: '2026-12-14', streak: 2 });
    expect(JSON.parse(sessionStorage.getItem('word-builder:daily') as string)).toEqual({ lastDate: '2026-12-14', streak: 2, days: ['2026-12-13', '2026-12-14'] });
  });

  it('ignores corrupt storage and survives storage that throws', () => {
    sessionStorage.setItem('word-builder:daily', '{oops');
    expect(readStreak()).toEqual(EMPTY_STREAK);
    sessionStorage.setItem('word-builder:daily', '3');
    expect(readStreak()).toEqual(EMPTY_STREAK);
    sessionStorage.setItem('word-builder:daily', JSON.stringify({ lastDate: '2026-12-13', streak: 0 }));
    expect(readStreak()).toEqual(EMPTY_STREAK);
    sessionStorage.setItem('word-builder:daily', JSON.stringify({ lastDate: 5, streak: 2 }));
    expect(readStreak()).toEqual(EMPTY_STREAK);
    const broken = {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(recordDaily('2026-12-14', broken)).toEqual({ lastDate: '2026-12-14', streak: 1, days: ['2026-12-14'] });
  });
});

describe('calendar', () => {
  it('lays out Monday-first weeks ending with the week of today', () => {
    // 2026-12-16 is a Wednesday.
    const days = streakCalendar(['2026-12-07', '2026-12-15'], '2026-12-16', 2);
    expect(days).toHaveLength(14);
    expect(days[0]).toEqual({ date: '2026-12-07', played: true, today: false, future: false });
    expect(days[9]).toEqual({ date: '2026-12-16', played: false, today: true, future: false });
    expect(days[13]).toEqual({ date: '2026-12-20', played: false, today: false, future: true });
    expect(streakCalendar([], '2026-12-14')).toHaveLength(CALENDAR_WEEKS * 7);
    expect(streakCalendar([], '2026-12-20', 1)[0]?.date).toBe('2026-12-14'); // a Sunday ends its week
  });

  it('keeps the played days for old saves and caps the history', () => {
    sessionStorage.setItem('word-builder:daily', JSON.stringify({ lastDate: '2026-12-13', streak: 2 }));
    expect(readStreak().days).toEqual(['2026-12-13']);
    sessionStorage.setItem('word-builder:daily', JSON.stringify({ lastDate: '2026-12-13', streak: 2, days: ['2026-12-12', 7, '2026-12-13'] }));
    expect(readStreak().days).toEqual(['2026-12-12', '2026-12-13']);
    let streak = EMPTY_STREAK;
    for (let i = 0; i < 130; i += 1) streak = advanceStreak(streak, `2026-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);
    expect(streak.days).toHaveLength(120);
  });
});

