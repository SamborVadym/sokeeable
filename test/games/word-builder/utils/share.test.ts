import {
  challengeShare,
  copyText,
  copyThenOpen,
  parseSkip,
  prefersShareSheet,
  SHARE_URL,
  shareLinks,
  shareMessage,
  shareResult,
  shareText,
  shareUrl,
  withoutSkipped,
} from '../../../../src/games/word-builder/utils/share';
import { translator } from '../../../../src/games/word-builder/utils/i18n';

describe('shareText', () => {
  it('says the score, the big word, the challenge and where to play', () => {
    expect(shareText({ bigWord: 'trouble', found: 9, total: 38 })).toBe(
      `🧩 I found 9 of 38 words in Word Builder!\nI made English words from the letters of TROUBLE.\nCan you find more? Play free on Sokeeable:\n${SHARE_URL}?skip=trouble&from=share`,
    );
  });

  it('adds the streak for the daily word', () => {
    expect(shareText({ bigWord: 'trouble', found: 9, total: 38, dailyStreak: 3 })).toContain('TROUBLE.\nDaily word, 3 day streak 🔥\nCan you find more?');
  });

  it('numbers a daily challenge and adds the place when it counts', () => {
    expect(shareText({ bigWord: 'trouble', found: 9, total: 38, challenge: { number: 12, place: 3, total: 41 } })).toBe(
      `🧩 I found 9 of 38 words in Word Builder Daily #12!\nI made English words from the letters of TROUBLE.\n#3 of 41 today 🏆\nCan you find more? Play free on Sokeeable:\n${SHARE_URL}?skip=trouble&from=share`,
    );
    expect(shareText({ bigWord: 'trouble', found: 9, total: 38, challenge: { number: 12, place: null, total: null } })).not.toContain('today');
  });

  it('never brags about 0 words: the game, what it is about and "Give it a try!"', () => {
    expect(shareMessage({ bigWord: 'trouble', found: 0, total: 38 })).toBe(
      'Word Builder 🧩\nYou make English words from the letters of one big word: TROUBLE.\nGive it a try! Play free on Sokeeable:',
    );
    expect(shareMessage({ bigWord: 'trouble', found: 0, total: 38, challenge: { number: 12, place: null, total: null } })).toMatch(/^Word Builder Daily #12 🧩\n/);
  });

  it('never lists any word the player found or missed, only the big word', () => {
    const text = shareText({ bigWord: 'trouble', found: 1, total: 20 });
    expect(text.split('\n')).toHaveLength(4);
  });
});

describe('the friend’s link', () => {
  it('opens the start page and names the big word to skip', () => {
    expect(shareUrl('Trouble')).toBe(`${SHARE_URL}?skip=trouble&from=share`);
  });

  it('reads only a plain lowercase word from the address', () => {
    expect(parseSkip('trouble')).toBe('trouble');
    expect(parseSkip('TROUBLE')).toBeNull();
    expect(parseSkip('trou ble')).toBeNull();
    expect(parseSkip('')).toBeNull();
    expect(parseSkip(null)).toBeNull();
  });

  it('leaves the skipped word out of the big words, unless it is the only one', () => {
    expect(withoutSkipped(['trouble', 'kitchen'], 'trouble')).toEqual(['kitchen']);
    expect(withoutSkipped(['trouble', 'kitchen'], null)).toEqual(['trouble', 'kitchen']);
    expect(withoutSkipped(['trouble'], 'trouble')).toEqual(['trouble']);
  });
});

describe('shareResult', () => {
  const abort = () => new DOMException('closed', 'AbortError');

  it('opens the share sheet when there is one', async () => {
    const share = jest.fn(() => Promise.resolve());
    expect(await shareResult('hello', { share })).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Word Builder', text: 'hello' });
  });

  it('does not copy when the player closes the share sheet', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    expect(await shareResult('hello', { share: () => Promise.reject(abort()), clipboard: { writeText } })).toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('copies to the clipboard where there is no share sheet', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    expect(await shareResult('hello', { clipboard: { writeText } })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('copies when the share sheet breaks for another reason', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    const share = () => Promise.reject(new Error('NotAllowedError'));
    expect(await shareResult('hello', { share, clipboard: { writeText } })).toBe('copied');
  });

  it('reports a failure when nothing works', async () => {
    expect(await shareResult('hello', {})).toBe('failed');
    expect(await shareResult('hello', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } })).toBe('failed');
  });

  it('uses the browser by default', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(await shareResult('hi')).toBe('copied');
    Reflect.deleteProperty(navigator, 'clipboard');
  });
});

describe('shareMessage and shareLinks', () => {
  const content = { bigWord: 'trouble', found: 9, total: 38 };

  it('leaves the link out of the message, for networks that take it separately', () => {
    expect(shareMessage(content)).not.toContain('http');
    expect(shareText(content)).toBe(`${shareMessage(content)}\n${SHARE_URL}?skip=trouble&from=share`);
  });

  it('builds a direct link for each network, with the text and the site address encoded', () => {
    const links = Object.fromEntries(shareLinks({ ...content, dailyStreak: 2 }).map((link) => [link.id, link]));
    expect(Object.keys(links)).toEqual(['telegram', 'whatsapp', 'viber', 'x', 'facebook', 'reddit']);
    const url = encodeURIComponent(`${SHARE_URL}?skip=trouble&from=share`);
    expect(links['telegram']?.href).toBe(`https://t.me/share/url?url=${encodeURIComponent(shareText({ ...content, dailyStreak: 2 }))}`);
    expect(links['whatsapp']?.href).toBe(`https://wa.me/?text=${encodeURIComponent(shareText({ ...content, dailyStreak: 2 }))}`);
    expect(links['viber']?.href).toMatch(/^viber:\/\/forward\?text=/);
    expect(links['x']?.href).toContain(`https://x.com/intent/post?text=`);
    expect(links['x']?.href).toContain(`&url=${url}`);
    expect(links['facebook']?.href).toBe(`https://www.facebook.com/sharer/sharer.php?u=${url}`);
    expect(links['reddit']?.href).toBe(`https://www.reddit.com/submit?url=${url}&title=${encodeURIComponent('I found 9 of 38 words in Word Builder')}`);
  });

  it('opens web pages in a new tab and hands the app link over', () => {
    expect(shareLinks(content).map((link) => [link.id, link.newTab])).toEqual([
      ['telegram', true],
      ['whatsapp', true],
      ['viber', false],
      ['x', true],
      ['facebook', true],
      ['reddit', true],
    ]);
  });

  it('never carries anything but the big word, the score and the link', () => {
    for (const link of shareLinks(content)) expect(decodeURIComponent(link.href)).not.toMatch(/missed/i);
  });
});

describe('prefersShareSheet', () => {
  const share = () => Promise.resolve();
  it('is for touch devices that have a share sheet', () => {
    expect(prefersShareSheet({ share }, true)).toBe(true);
    expect(prefersShareSheet({ share }, false)).toBe(false);
    expect(prefersShareSheet({}, true)).toBe(false);
  });

  it('looks at the browser by default', () => {
    expect(prefersShareSheet()).toBe(false); // jsdom: no touch, no share sheet
  });
});

describe('copyText', () => {
  it('copies, and says when it cannot', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    expect(await copyText('a', { clipboard: { writeText } })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('a');
    expect(await copyText('a', {})).toBe('failed');
    expect(await copyText('a', { clipboard: { writeText: () => Promise.reject(new Error('no')) } })).toBe('failed');
  });
});

describe('copyThenOpen', () => {
  const href = 'https://network.test/share';
  const fakeTab = () => ({ close: jest.fn(), opener: {} as unknown, location: { href: '' } });
  const setup = (copyOutcome: 'copied' | 'failed' = 'copied') => {
    const calls: string[] = [];
    const tab = fakeTab();
    const open = jest.fn(() => (calls.push('open'), tab));
    const copy = jest.fn(() => (calls.push('copy'), Promise.resolve(copyOutcome)));
    const navigate = jest.fn();
    return { calls, tab, open, copy, navigate, deps: { open, copy, navigate } as never };
  };

  it('opens the tab at once, copies, then sends the tab to the network', async () => {
    const { calls, tab, open, copy, deps } = setup();
    const pending = copyThenOpen(href, true, 'result', deps);
    expect(calls).toEqual(['open', 'copy']); // both started inside the click, before anything is awaited
    expect(await pending).toBe('copied');
    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    expect(copy).toHaveBeenCalledWith('result');
    expect(tab.location.href).toBe(href);
    expect(tab.opener).toBeNull();
  });

  it('opens nothing, and closes the empty tab, when the copy fails', async () => {
    const { tab, navigate, deps } = setup('failed');
    expect(await copyThenOpen(href, true, 'result', deps)).toBe('failed');
    expect(tab.close).toHaveBeenCalled();
    expect(tab.location.href).toBe('');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says so when the browser blocks the new tab, and does not copy', async () => {
    const copy = jest.fn();
    expect(await copyThenOpen(href, true, 'result', { open: () => null, copy } as never)).toBe('blocked');
    expect(copy).not.toHaveBeenCalled();
  });

  it('hands an app link over to the app from this page, after the copy', async () => {
    const { open, navigate, deps } = setup();
    expect(await copyThenOpen('viber://forward?text=x', false, 'result', deps)).toBe('copied');
    expect(open).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('viber://forward?text=x');
  });

  it('does not open an app link when the copy fails', async () => {
    const { navigate, deps } = setup('failed');
    expect(await copyThenOpen('viber://forward?text=x', false, 'result', deps)).toBe('failed');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('uses the browser\'s window.open by default', async () => {
    const tab = fakeTab();
    const open = jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    expect(await copyThenOpen(href, true, 'result', { copy: () => Promise.resolve('copied') })).toBe('copied');
    expect(open).toHaveBeenCalledWith('about:blank', '_blank');
    open.mockRestore();
  });
});

describe('the shared result in Ukrainian', () => {
  const content = { bigWord: 'trouble', found: 12, total: 40, dailyStreak: 2 };

  it('says the same lines in Ukrainian, with the streak in the right form', () => {
    const t = translator('uk');
    expect(shareText(content, t).split('\n').slice(0, 4)).toEqual([
      '🧩 У мене 12 з 40 слів у Word Builder!',
      'Вдалося скласти англійські слова з літер слова TROUBLE.',
      'Слово дня, серія 2 дні 🔥',
      'Зможеш знайти більше? Грай безкоштовно на Sokeeable:',
    ]);
    expect(shareText({ ...content, dailyStreak: 5 }, t)).toContain('серія 5 днів');
    expect(shareMessage(content, t)).not.toContain('https://');
    const reddit = shareLinks(content, t).find((link) => link.id === 'reddit');
    expect(decodeURIComponent(reddit?.href ?? '')).toContain('Знайдено 12 з 40 слів у Word Builder');
  });
});

describe('challengeShare', () => {
  it('numbers a challenge, with the place once known', () => {
    const challenge = { number: 3, counted: true, day: '2026-12-18' };
    expect(challengeShare(challenge, { place: 1, total: 9 })).toEqual({ number: 3, place: 1, total: 9 });
    expect(challengeShare(challenge, null)).toEqual({ number: 3, place: null, total: null });
    expect(challengeShare({ ...challenge, number: null }, null)).toBeNull();
    expect(challengeShare(null, null)).toBeNull();
  });
});
