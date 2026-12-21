import {
  clipUserAgent,
  descriptionError,
  fitInside,
  pickScreenshots,
  replyEmailError,
  reportPage,
  screenshotPath,
  screenSize,
  withoutScreenshot,
} from '../../src/utils/bugReport';

const file = (type: string, size = 1000) => ({ type, size });

describe('descriptionError', () => {
  it('asks for a description, a longer one, or a shorter one', () => {
    expect(descriptionError('   ')).toBe('bugReport.error.descriptionMissing');
    expect(descriptionError(' too short ')).toBe('bugReport.error.descriptionShort');
    expect(descriptionError('x'.repeat(2001))).toBe('bugReport.error.descriptionLong');
  });

  it('accepts 10 to 2000 characters once trimmed', () => {
    expect(descriptionError('  0123456789  ')).toBeNull();
    expect(descriptionError('x'.repeat(2000))).toBeNull();
  });
});

describe('replyEmailError', () => {
  it('lets the email be empty, but not wrong', () => {
    expect(replyEmailError('  ')).toBeNull();
    expect(replyEmailError(' ann@example.com ')).toBeNull();
    expect(replyEmailError('ann@')).toBe('auth.error.emailInvalid');
  });
});

describe('pickScreenshots', () => {
  it('takes pictures up to three in all', () => {
    const picked = [file('image/png'), file('image/jpeg'), file('image/webp')];
    expect(pickScreenshots(picked, 1)).toEqual({ files: picked.slice(0, 2), error: 'bugReport.error.screenshotCount' });
    expect(pickScreenshots(picked, 0)).toEqual({ files: picked, error: null });
    expect(pickScreenshots(picked, 3).files).toEqual([]);
  });

  it('leaves out files that are not pictures or are too big, and says why', () => {
    const good = file('image/gif');
    expect(pickScreenshots([file('application/pdf'), good], 0)).toEqual({ files: [good], error: 'bugReport.error.screenshotType' });
    expect(pickScreenshots([file('image/png', 21 * 1024 * 1024)], 0)).toEqual({ files: [], error: 'bugReport.error.screenshotSize' });
  });
});

describe('withoutScreenshot', () => {
  it('takes one screenshot out by its id', () => {
    const blob = new Blob(['x']);
    const shots = [{ id: 1, name: 'a', blob }, { id: 2, name: 'b', blob }];
    expect(withoutScreenshot(shots, 1)).toEqual([shots[1]]);
  });
});

describe('fitInside', () => {
  it('shrinks the longer side to the limit and keeps the shape', () => {
    expect(fitInside(3200, 1800, 1600)).toEqual({ width: 1600, height: 900 });
    expect(fitInside(1170, 2532, 1600)).toEqual({ width: 739, height: 1600 });
  });

  it('never enlarges, and never gives a side of 0', () => {
    expect(fitInside(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitInside(10_000, 1, 1600)).toEqual({ width: 1600, height: 1 });
  });
});

describe('reportPage', () => {
  it('keeps a path of the site, cut to 300 characters', () => {
    expect(reportPage('/word-dice?play=round')).toBe('/word-dice?play=round');
    expect(reportPage(`/${'a'.repeat(400)}`)).toHaveLength(300);
  });

  it('gives the home page for anything else', () => {
    expect(reportPage(undefined)).toBe('/');
    expect(reportPage('https://example.com')).toBe('/');
    expect(reportPage('//example.com')).toBe('/');
  });
});

describe('the context', () => {
  it('writes the window size as the database keeps it', () => {
    expect(screenSize(390.4, 844)).toBe('390x844');
    expect(screenSize(-1, 1e9)).toBe('0x99999');
  });

  it('cuts the browser description to 400 characters', () => {
    expect(clipUserAgent('x'.repeat(500))).toHaveLength(400);
  });

  it('names screenshots in the report folder from 1', () => {
    expect(screenshotPath('r1', 0, 'image/webp')).toBe('r1/1.webp');
    expect(screenshotPath('r1', 2, 'image/jpeg')).toBe('r1/3.jpg');
  });
});
