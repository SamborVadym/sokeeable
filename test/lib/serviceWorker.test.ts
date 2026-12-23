import { startServiceWorker, type WorkerScope } from '../../src/lib/serviceWorker';

const SCOPE = 'https://example.test/sokeeable/';

const setup = (open: Array<{ url: string }> = []) => {
  const listeners: Record<string, (event: never) => void> = {};
  const tabs = open.map(({ url }) => ({ url, focus: jest.fn(async () => undefined), navigate: jest.fn(async () => undefined) }));
  const scope = {
    registration: { scope: SCOPE, showNotification: jest.fn(async () => undefined) },
    clients: { matchAll: jest.fn(async () => tabs), openWindow: jest.fn(async () => undefined), claim: jest.fn(async () => undefined) },
    skipWaiting: jest.fn(async () => undefined),
    addEventListener: (type: string, listener: (event: never) => void) => {
      listeners[type] = listener;
    },
  } satisfies WorkerScope;
  startServiceWorker(scope);
  const fire = async (type: string, event: object) => {
    const waits: Promise<unknown>[] = [];
    listeners[type]?.({ ...event, waitUntil: (promise: Promise<unknown>) => waits.push(promise) } as never);
    await Promise.all(waits);
    return waits.length;
  };
  return { scope, tabs, fire };
};

describe('the service worker', () => {
  it('takes over at once when installed and activated', async () => {
    const { scope, fire } = setup();
    await fire('install', {});
    await fire('activate', {});
    expect(scope.skipWaiting).toHaveBeenCalled();
    expect(scope.clients.claim).toHaveBeenCalled();
  });

  it('shows a push as a notification that opens its page', async () => {
    const { scope, fire } = setup();
    await fire('push', { data: { json: () => ({ kind: 'duelInvite', lang: 'en', data: { game: 'word-builder', id: 'd1', name: 'Olena' } }) } });
    expect(scope.registration.showNotification).toHaveBeenCalledWith('A duel invitation', {
      body: 'Olena invited you to a Word Builder duel. Tap to play.',
      icon: `${SCOPE}icon-192.png`,
      badge: `${SCOPE}icon-192.png`,
      tag: 'duel-d1',
      renotify: true,
      lang: 'en',
      data: { url: `${SCOPE}word-builder/duel/d1` },
    });
  });

  it('shows nothing for a push it doesn’t know or can’t read', async () => {
    const { scope, fire } = setup();
    expect(await fire('push', { data: null })).toBe(0);
    expect(await fire('push', { data: { json: () => { throw new Error('not json'); } } })).toBe(0);
    expect(await fire('push', { data: { json: () => ({ kind: 'ad' }) } })).toBe(0);
    expect(scope.registration.showNotification).not.toHaveBeenCalled();
  });

  it('opens the page in a tab of the site when one is open', async () => {
    const { scope, tabs, fire } = setup([{ url: 'https://other.test/' }, { url: `${SCOPE}games` }]);
    const close = jest.fn();
    await fire('notificationclick', { notification: { close, data: { url: `${SCOPE}word-dice?duel=d2` } } });
    expect(close).toHaveBeenCalled();
    expect(tabs[1]?.focus).toHaveBeenCalled();
    expect(tabs[1]?.navigate).toHaveBeenCalledWith(`${SCOPE}word-dice?duel=d2`);
    expect(scope.clients.openWindow).not.toHaveBeenCalled();
  });

  it('opens a new window otherwise, and only ever a page of the site', async () => {
    const { scope, fire } = setup();
    await fire('notificationclick', { notification: { close: jest.fn(), data: { url: 'https://evil.test/' } } });
    await fire('notificationclick', { notification: { close: jest.fn(), data: null } });
    await fire('notificationclick', { notification: { close: jest.fn(), data: { url: `${SCOPE}` } } });
    expect(scope.clients.openWindow.mock.calls).toEqual([[SCOPE], [SCOPE], [SCOPE]]);
  });
});
