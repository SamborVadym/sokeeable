import {
  allHours,
  barBackground,
  barPercent,
  deviceLabelKey,
  deviceOf,
  formatVisitDay,
  isAutomated,
  isSharedLink,
  pageLabelKey,
  pageOf,
  parseVisitReport,
  visitTotals,
} from '../../src/utils/visits';

const REPORT = {
  days: [{ day: '2026-12-23', people: 1, visits: 2, pages: '5', rounds: 1 }],
  pages: [{ key: 'word-builder', count: 3 }],
  rounds: [{ key: 'word-builder', count: 1 }],
  entries: [{ key: 'home', count: 2 }],
  devices: [{ key: 'phone', count: 2 }],
  shared: 1,
  hours: [{ hour: 21, count: 2 }],
};

describe('pageOf', () => {
  it('names a page or a game, never the rest of the address', () => {
    expect(pageOf('/')).toBe('home');
    expect(pageOf('/stats')).toBe('stats');
    expect(pageOf('/report-bug')).toBe('report-bug');
    expect(pageOf('/word-builder/duel/1234-abcd')).toBe('word-builder');
    expect(pageOf('/listen-and-type')).toBe('listen-and-type');
    expect(pageOf('/no-such-page/x')).toBe('other');
  });
});

describe('deviceOf', () => {
  it('tells a phone, a tablet and a computer apart', () => {
    expect(deviceOf(390, 844, true)).toBe('phone');
    expect(deviceOf(844, 390, true)).toBe('phone');
    expect(deviceOf(820, 1180, true)).toBe('tablet');
    expect(deviceOf(390, 844, false)).toBe('computer');
  });
});

describe('isSharedLink', () => {
  it('counts shared results, old ?skip= links and duel links', () => {
    expect(isSharedLink('/word-dice', '?from=share')).toBe(true);
    expect(isSharedLink('/word-builder', '?skip=trouble')).toBe(true);
    expect(isSharedLink('/memory-match/duel/abc', '')).toBe(true);
    expect(isSharedLink('/word-dice', '?play=round')).toBe(false);
    expect(isSharedLink('/', '?from=menu')).toBe(false);
  });
});

it('leaves out browsers driven by a program', () => {
  expect(isAutomated({ webdriver: true })).toBe(true);
  expect(isAutomated({ webdriver: false })).toBe(false);
});

describe('parseVisitReport', () => {
  it('reads the database reply, numbers sent as text included', () => {
    expect(parseVisitReport(REPORT)).toEqual({ ...REPORT, days: [{ day: '2026-12-23', people: 1, visits: 2, pages: 5, rounds: 1 }] });
  });

  it('reads a day from before people were counted as none', () => {
    expect(parseVisitReport({ ...REPORT, days: [{ day: '2026-12-23', visits: 2, pages: 5, rounds: 1 }] })?.days[0]?.people).toBe(0);
  });

  it.each([
    ['not an object', null],
    ['a day without its numbers', { ...REPORT, days: [{ day: '2026-12-23', visits: 1 }] }],
    ['a day with a broken count of people', { ...REPORT, days: [{ day: '2026-12-23', people: 'x', visits: 1, pages: 1, rounds: 1 }] }],
    ['a day that is not text', { ...REPORT, days: [{ day: 1, visits: 1, pages: 1, rounds: 1 }] }],
    ['a count without a key', { ...REPORT, pages: [{ count: 1 }] }],
    ['a negative count', { ...REPORT, devices: [{ key: 'phone', count: -1 }] }],
    ['an hour out of range', { ...REPORT, hours: [{ hour: 24, count: 1 }] }],
    ['an hour that is not an object', { ...REPORT, hours: [3] }],
    ['a missing list', { ...REPORT, rounds: undefined }],
    ['no shared count', { ...REPORT, shared: 'many' }],
  ])('refuses %s', (_title, raw) => {
    expect(parseVisitReport(raw)).toBeNull();
  });
});

it('adds up the days', () => {
  expect(
    visitTotals([
      { day: 'a', people: 1, visits: 1, pages: 2, rounds: 3 },
      { day: 'b', people: 2, visits: 4, pages: 5, rounds: 6 },
    ]),
  ).toEqual({ people: 3, visits: 5, pages: 7, rounds: 9 });
});

it('fills in the hours without visits', () => {
  const hours = allHours([{ hour: 3, count: 7 }]);
  expect(hours).toHaveLength(24);
  expect(hours[3]).toEqual({ hour: 3, count: 7 });
  expect(hours[4]).toEqual({ hour: 4, count: 0 });
});

it('sizes bars against the biggest value', () => {
  expect(barPercent(5, 10)).toBe(50);
  expect(barPercent(0, 0)).toBe(0);
  expect(barBackground(40).backgroundImage).toContain('40%');
});

it('finds the text of a page, a game and a device', () => {
  expect(pageLabelKey('word-dice')).toBe('game.word-dice.title');
  expect(pageLabelKey('stats')).toBe('visits.page.stats');
  expect(pageLabelKey('nope')).toBe('visits.page.other');
  expect(deviceLabelKey('tablet')).toBe('visits.device.tablet');
  expect(deviceLabelKey('watch')).toBe('visits.page.other');
});

it('writes a Kyiv day as a short date', () => {
  expect(formatVisitDay('2026-12-23', 'en')).toBe('Wed, Dec 23');
});
