import { isScreenKeyboardOpen, KEYBOARD_MIN_PX } from '../../../../src/games/typing-speed-test/utils/screenKeyboard';

describe('isScreenKeyboardOpen', () => {
  it('is open when the visible area is much shorter than the page', () => {
    expect(isScreenKeyboardOpen(800, 450)).toBe(true);
    expect(isScreenKeyboardOpen(800, 800 - KEYBOARD_MIN_PX)).toBe(true);
  });

  it('is closed when only the browser bars change the height', () => {
    expect(isScreenKeyboardOpen(800, 800)).toBe(false);
    expect(isScreenKeyboardOpen(800, 720)).toBe(false);
  });

  it('is closed when the page is only zoomed in', () => {
    expect(isScreenKeyboardOpen(800, 400, 2)).toBe(false);
    expect(isScreenKeyboardOpen(800, 200, 2)).toBe(true);
  });
});
