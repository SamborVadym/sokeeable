import type { CardLayout } from '../../../../src/games/word-builder/types/share';
import { translator } from '../../../../src/games/word-builder/utils/i18n';
import { SHARE_URL_DISPLAY, shareText } from '../../../../src/games/word-builder/utils/share';
import { CARD_HEIGHT, CARD_WIDTH, cardLayout, downloadBlob, drawCard, renderCard, saveCard, shareCard, shareImage } from '../../../../src/games/word-builder/utils/shareCard';

const content = { bigWord: 'trouble', found: 9, total: 38 };
const texts = (layout: CardLayout) => layout.ops.flatMap((op) => (op.kind === 'text' ? [op.text] : []));
const blob = new Blob(['png'], { type: 'image/png' });
const file = new File(['png'], 'word-builder.png', { type: 'image/png' });

describe('cardLayout', () => {
  it('is story size', () => {
    const layout = cardLayout(content);
    expect([layout.width, layout.height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
    expect(CARD_WIDTH / CARD_HEIGHT).toBeCloseTo(9 / 16);
  });

  it('says exactly what the shared text says, line for line (without the site’s name after the title, the link without https:// and without the friend’s skip)', () => {
    for (const dailyStreak of [null, 3]) {
      const full = { ...content, dailyStreak };
      expect(texts(cardLayout(full))).toEqual(shareText(full).replace(' on Sokeeable', '').replace('https://', '').replace('?skip=trouble&from=share', '').split('\n'));
    }
  });

  it('shows the word, the score, the link, and the streak only for the daily word', () => {
    expect(texts(cardLayout(content))).toEqual(['Word Builder 🧩', 'Word: TROUBLE', 'I found 9 of 38 words!', `Try it: ${SHARE_URL_DISPLAY}`]);
    expect(texts(cardLayout({ ...content, dailyStreak: 3 }))).toContain('Daily word, 3 day streak 🔥');
  });

  it('keeps everything in the middle square, so a square thumbnail crop still shows all of it', () => {
    const ys = cardLayout({ ...content, dailyStreak: 3 }).ops.flatMap((op) => (op.kind === 'text' ? [op.y] : []));
    const top = (CARD_HEIGHT - CARD_WIDTH) / 2;
    expect(Math.min(...ys)).toBeGreaterThan(top);
    expect(Math.max(...ys)).toBeLessThan(top + CARD_WIDTH);
  });

  it('uses big text, centred, that cannot run off the card', () => {
    for (const op of cardLayout(content).ops) {
      if (op.kind !== 'text') continue;
      expect(op.size).toBeGreaterThanOrEqual(52);
      expect(op.x).toBe(CARD_WIDTH / 2);
      expect(op.maxWidth).toBeLessThanOrEqual(CARD_WIDTH - 100);
    }
  });

  it('puts the lines in order, without overlap', () => {
    const ops = cardLayout({ ...content, dailyStreak: 3 }).ops.flatMap((op) => (op.kind === 'text' ? [op] : []));
    for (let index = 1; index < ops.length; index += 1) {
      const previous = ops[index - 1];
      const current = ops[index];
      expect((current?.y ?? 0) - (previous?.y ?? 0)).toBeGreaterThan(current?.size ?? 0);
    }
  });
});

const fakeContext = (withRoundRect = true) => {
  const calls: string[] = [];
  const context = {
    fillStyle: '',
    font: '',
    textAlign: 'left' as CanvasTextAlign,
    fillRect: (...args: number[]) => calls.push(`fillRect ${args.join(',')}`),
    fillText: (text: string, _x: number, _y: number, maxWidth?: number) => calls.push(`fillText ${text} ${maxWidth}`),
    beginPath: () => calls.push('beginPath'),
    fill: () => calls.push('fill'),
    rect: () => calls.push('rect'),
    ...(withRoundRect ? { roundRect: () => calls.push('roundRect') } : {}),
  };
  return { context, calls };
};

const withTile: CardLayout = {
  width: 100,
  height: 100,
  background: '#000',
  ops: [{ kind: 'rect', x: 1, y: 2, width: 3, height: 4, radius: 1, fill: '#fff' }],
};

describe('drawCard', () => {
  it('paints the background and each line, squeezed to fit', () => {
    const { context, calls } = fakeContext();
    drawCard(context, cardLayout(content));
    expect(calls[0]).toBe(`fillRect 0,0,${CARD_WIDTH},${CARD_HEIGHT}`);
    expect(calls).toContain('fillText I found 9 of 38 words! 920');
    expect(context.font).toMatch(/^700 \d+px Arial/);
    expect(context.textAlign).toBe('center');
  });

  it('paints a rectangle with rounded corners where the browser can, and plain ones where not', () => {
    const rounded = fakeContext();
    drawCard(rounded.context, withTile);
    expect(rounded.calls).toContain('roundRect');
    const plain = fakeContext(false);
    drawCard(plain.context, withTile);
    expect(plain.calls).toContain('rect');
    expect(plain.calls).not.toContain('roundRect');
  });
});

describe('renderCard', () => {
  it('makes a PNG at story size', async () => {
    const { context } = fakeContext();
    const canvas = { width: 0, height: 0, getContext: () => context, toBlob: (done: (blob: Blob | null) => void) => done(blob) };
    expect(await renderCard(content, () => canvas)).toBe(blob);
    expect([canvas.width, canvas.height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
  });

  it('rejects when there is no canvas or no image', async () => {
    const noContext = { width: 0, height: 0, getContext: () => null, toBlob: jest.fn() };
    await expect(renderCard(content, () => noContext)).rejects.toThrow('No canvas');
    const { context } = fakeContext();
    const noBlob = { width: 0, height: 0, getContext: () => context, toBlob: (done: (blob: Blob | null) => void) => done(null) };
    await expect(renderCard(content, () => noBlob)).rejects.toThrow('No image');
  });

  it('uses a real canvas element by default (jsdom has no drawing, so it fails cleanly)', async () => {
    await expect(renderCard(content)).rejects.toThrow('No canvas');
  });
});

describe('shareImage', () => {
  const createFile = () => file;

  it('shares the picture through the share sheet where files are supported', async () => {
    const share = jest.fn(() => Promise.resolve());
    const download = jest.fn();
    const target = { share, canShare: () => true };
    expect(await shareImage(blob, { target, download, createFile })).toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Word Builder', files: [file] });
    expect(download).not.toHaveBeenCalled();
  });

  it('sends the text along with the picture when it has one', async () => {
    const share = jest.fn(() => Promise.resolve());
    await shareImage(blob, { target: { share, canShare: () => true }, createFile, text: 'hello' });
    expect(share).toHaveBeenCalledWith({ title: 'Word Builder', text: 'hello', files: [file] });
  });

  it('does not download when the player closes the sheet', async () => {
    const download = jest.fn();
    const target = { share: () => Promise.reject(new DOMException('x', 'AbortError')), canShare: () => true };
    expect(await shareImage(blob, { target, download, createFile })).toBe('cancelled');
    expect(download).not.toHaveBeenCalled();
  });

  it('downloads where files cannot be shared, or when the sheet breaks', async () => {
    const download = jest.fn();
    expect(await shareImage(blob, { target: {}, download, createFile })).toBe('downloaded');
    expect(await shareImage(blob, { target: { share: () => Promise.resolve(), canShare: () => false }, download, createFile })).toBe('downloaded');
    const broken = { share: () => Promise.reject(new Error('NotAllowedError')), canShare: () => true };
    expect(await shareImage(blob, { target: broken, download, createFile })).toBe('downloaded');
    expect(download).toHaveBeenCalledTimes(3);
  });

  it('fails when even the download does not work', async () => {
    const download = () => {
      throw new Error('blocked');
    };
    expect(await shareImage(blob, { target: {}, download, createFile })).toBe('failed');
  });

  it('builds a PNG file by default', async () => {
    const download = jest.fn();
    expect(await shareImage(blob, { target: {}, download })).toBe('downloaded');
  });
});

describe('shareCard', () => {
  it('renders and shares', async () => {
    const download = jest.fn();
    expect(await shareCard(content, { render: () => Promise.resolve(blob), target: {}, download })).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(blob);
  });

  it('shares the same text as the text share, along with the picture', async () => {
    const share = jest.fn(() => Promise.resolve());
    await shareCard(content, { render: () => Promise.resolve(blob), target: { share, canShare: () => true }, createFile: () => file });
    expect(share).toHaveBeenCalledWith({ title: 'Word Builder', text: shareText(content), files: [file] });
  });

  it('fails when the picture cannot be made', async () => {
    expect(await shareCard(content, { render: () => Promise.reject(new Error('no canvas')) })).toBe('failed');
  });
});

describe('saveCard', () => {
  it('makes the picture and saves it, without any share sheet', async () => {
    const download = jest.fn();
    expect(await saveCard(content, { render: () => Promise.resolve(blob), download })).toBe('downloaded');
    expect(download).toHaveBeenCalledWith(blob);
  });

  it('fails when the picture cannot be made or saved', async () => {
    expect(await saveCard(content, { render: () => Promise.reject(new Error('no canvas')) })).toBe('failed');
    const broken = () => {
      throw new Error('blocked');
    };
    expect(await saveCard(content, { render: () => Promise.resolve(blob), download: broken })).toBe('failed');
  });
});

describe('downloadBlob', () => {
  it('clicks a temporary download link and cleans up', () => {
    const urls = { createObjectURL: jest.fn(() => 'blob:x'), revokeObjectURL: jest.fn() };
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadBlob(blob, document, urls);
    expect(click).toHaveBeenCalled();
    expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:x');
    expect(document.querySelector('a[download]')).toBeNull();
    click.mockRestore();
  });

  it('uses the browser by default', () => {
    Object.assign(URL, { createObjectURL: jest.fn(() => 'blob:y'), revokeObjectURL: jest.fn() });
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadBlob(blob);
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });
});

describe('cardLayout in Ukrainian', () => {
  it('draws the same lines as the Ukrainian text', () => {
    const t = translator('uk');
    const layout = cardLayout({ bigWord: 'trouble', found: 3, total: 9 }, t);
    const drawn = layout.ops.flatMap((op) => (op.kind === 'text' ? [op.text] : []));
    expect(drawn).toContain('Я знайшов 3 з 9 слів!');
  });
});
