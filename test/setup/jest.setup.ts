import { TextDecoder, TextEncoder } from 'node:util';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';
import { useAppStore } from '../../src/store/appStore';

// jsdom lacks these; react-router needs them.
Object.assign(globalThis, { TextEncoder, TextDecoder });
// The data router (main.tsx, the game page's leave tests) makes a Request for each navigation; it only reads these.
if (typeof globalThis.Request === 'undefined') {
  Object.assign(globalThis, {
    Request: class {
      readonly url: string;
      readonly method: string;
      readonly signal: AbortSignal | null;
      constructor(url: string | URL, init: RequestInit = {}) {
        this.url = String(url);
        this.method = init.method ?? 'GET';
        this.signal = init.signal ?? null;
      }
    },
  });
}
// jsdom only logs "not implemented" for this; a new page scrolls to the top with it (usePageTop).
window.scrollTo = () => undefined;

// The interface opens in English, but most page tests were written against the Ukrainian texts: they start in
// Ukrainian, as a player who picked it. A test of the default resets the store to its initial state first.
beforeEach(() => {
  useAppStore.setState(({ settings }) => ({ settings: { ...settings, language: 'uk' } }));
  // Setting it saves it; a test still starts with nothing in the tab.
  sessionStorage.clear();
});

afterEach(() => {
  // Unmount first, so resetting the store doesn't re-render a finished test outside act().
  cleanup();
  // The store is one per app: every test starts from its initial state (reset first, as that writes the settings).
  useAppStore.setState(useAppStore.getInitialState(), true);
  sessionStorage.clear();
  localStorage.clear();
});
