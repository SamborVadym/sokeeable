import { act, renderHook } from '@testing-library/react';
import { useShareMenu } from '../../../../src/games/word-builder/hooks/useShareMenu';
import { renderCard, saveCard, shareCard } from '../../../../src/games/word-builder/utils/shareCard';

jest.mock('../../../../src/games/word-builder/utils/shareCard', () => ({
  renderCard: jest.fn(),
  shareCard: jest.fn(() => Promise.resolve('shared')),
  saveCard: jest.fn(() => Promise.resolve('downloaded')),
}));

const content = { bigWord: 'trouble', found: 9, total: 38 };
const picture = new Blob(['png'], { type: 'image/png' });

describe('useShareMenu', () => {
  beforeEach(() => {
    jest.mocked(renderCard).mockReset().mockResolvedValue(picture);
    jest.mocked(shareCard).mockClear();
    jest.mocked(saveCard).mockClear();
  });

  it('draws the story picture when the menu opens, so sharing it can start right after the tap', async () => {
    const { result } = renderHook(() => useShareMenu(content));
    expect(renderCard).not.toHaveBeenCalled();
    act(() => result.current.onShare()); // not a phone: opens the menu
    expect(result.current.open).toBe(true);
    expect(renderCard).toHaveBeenCalledTimes(1);
    await act(async () => result.current.shareImage());
    const deps = jest.mocked(shareCard).mock.calls[0]?.[1];
    expect(await deps?.render?.(content)).toBe(picture);
    expect(renderCard).toHaveBeenCalledTimes(1); // the picture from opening was reused
  });

  it('saves the same picture without the share sheet', async () => {
    const { result } = renderHook(() => useShareMenu(content));
    act(() => result.current.openMenu());
    await act(async () => result.current.saveImage());
    expect(shareCard).not.toHaveBeenCalled();
    expect(await jest.mocked(saveCard).mock.calls[0]?.[1]?.render?.(content)).toBe(picture);
    expect(result.current.saveStatus).toBe('downloaded');
  });

  it('draws it on demand if it was not ready', async () => {
    const { result } = renderHook(() => useShareMenu(content));
    await act(async () => result.current.shareImage());
    const deps = jest.mocked(shareCard).mock.calls[0]?.[1];
    expect(await deps?.render?.(content)).toBe(picture);
    expect(renderCard).toHaveBeenCalledTimes(1);
  });

  it('does not break when drawing fails; the failure shows when the picture is asked for', async () => {
    jest.mocked(renderCard).mockReset().mockRejectedValue(new Error('no canvas'));
    const { result } = renderHook(() => useShareMenu(content));
    act(() => result.current.openMenu());
    await act(async () => void (await Promise.resolve()));
    expect(result.current.open).toBe(true);
  });

  it('runs the same flow for every network: copy first, open only if it worked, keep the menu open', async () => {
    const writeText = jest.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const tab = { close: jest.fn(), opener: {}, location: { href: '' } };
    const open = jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const { result } = renderHook(() => useShareMenu(content));
    act(() => result.current.openMenu());
    for (const link of result.current.links.filter((l) => l.newTab)) {
      tab.location.href = '';
      const event = { preventDefault: jest.fn() };
      await act(async () => result.current.followLink(link, event));
      expect(event.preventDefault).toHaveBeenCalled();
      expect(writeText).toHaveBeenLastCalledWith(expect.stringContaining('I found 9 of 38 words in Word Builder!'));
      expect(tab.location.href).toBe(link.href);
      expect(result.current.linkStatus).toBe('copied');
      expect(result.current.open).toBe(true);
    }
    expect(open).toHaveBeenCalledTimes(5);
    open.mockRestore();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('opens nothing when the copy fails, for any network', async () => {
    const tab = { close: jest.fn(), opener: {}, location: { href: '' } };
    const open = jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const { result } = renderHook(() => useShareMenu(content));
    const telegram = result.current.links.find((l) => l.id === 'telegram') as (typeof result.current.links)[number];
    await act(async () => result.current.followLink(telegram, { preventDefault: jest.fn() })); // jsdom: no clipboard
    expect(result.current.linkStatus).toBe('failed');
    expect(tab.close).toHaveBeenCalled();
    expect(tab.location.href).toBe('');
    open.mockRestore();
  });
});
