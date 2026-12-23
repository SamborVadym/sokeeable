/**
 * How much of the page an on-screen keyboard must cover before we count it as open. The browser's
 * own bars (address bar, toolbar) change the visible height by well under this when they slide in
 * or out while the page scrolls; a phone keyboard covers far more.
 */
export const KEYBOARD_MIN_PX = 150;

/**
 * Whether an on-screen keyboard is covering the page: the visible area (`viewportHeight`, scaled
 * back up when the page is zoomed in) is much shorter than the layout viewport (`innerHeight`).
 */
export const isScreenKeyboardOpen = (innerHeight: number, viewportHeight: number, scale = 1): boolean =>
  innerHeight - viewportHeight * scale >= KEYBOARD_MIN_PX;
