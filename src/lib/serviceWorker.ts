import { parsePushPayload, pushNotice } from '../utils/push';

/** The few parts of a service worker's global scope this one uses (the DOM types have no `ServiceWorkerGlobalScope`). */
type ExtendableEvent = Event & { waitUntil: (promise: Promise<unknown>) => void };
type PushEvent = ExtendableEvent & { data: { json: () => unknown } | null };
type NotificationClickEvent = ExtendableEvent & { notification: { close: () => void; data: unknown } };
type WindowClient = { url: string; focus: () => Promise<unknown>; navigate: (url: string) => Promise<unknown> };

export type WorkerScope = {
  registration: {
    scope: string;
    showNotification: (title: string, options: NotificationOptions) => Promise<void>;
  };
  clients: {
    matchAll: (options: { type: 'window'; includeUncontrolled: boolean }) => Promise<readonly WindowClient[]>;
    openWindow: (url: string) => Promise<unknown>;
    claim: () => Promise<void>;
  };
  skipWaiting: () => Promise<void>;
  addEventListener: (type: string, listener: (event: never) => void) => void;
};

const readJson = (event: PushEvent): unknown => {
  try {
    return event.data?.json() ?? null;
  } catch {
    return null;
  }
};

/**
 * Sokeeable's service worker: it only shows push notifications and opens the page one is about. It caches nothing,
 * so the site loads exactly as without it.
 */
export const startServiceWorker = (scope: WorkerScope): void => {
  const icon = new URL('icon-192.png', scope.registration.scope).href;

  scope.addEventListener('install', (event: ExtendableEvent) => event.waitUntil(scope.skipWaiting()));
  scope.addEventListener('activate', (event: ExtendableEvent) => event.waitUntil(scope.clients.claim()));

  scope.addEventListener('push', (event: PushEvent) => {
    const payload = parsePushPayload(readJson(event));
    if (!payload) return;
    const notice = pushNotice(payload);
    const url = new URL(notice.path, scope.registration.scope).href;
    // renotify: a new push with the tag of one still in Notification Center (yesterday's streak reminder) alerts
    // again instead of quietly replacing it. TypeScript's NotificationOptions doesn't list it yet.
    const options: NotificationOptions & { renotify: boolean } = { body: notice.body, icon, badge: icon, tag: notice.tag, renotify: true, lang: payload.lang, data: { url } };
    event.waitUntil(scope.registration.showNotification(notice.title, options));
  });

  scope.addEventListener('notificationclick', (event: NotificationClickEvent) => {
    event.notification.close();
    const data = event.notification.data;
    const wanted = typeof data === 'object' && data !== null && 'url' in data && typeof data.url === 'string' ? data.url : scope.registration.scope;
    // Only pages of this site: anything else opens the home page.
    const url = wanted.startsWith(scope.registration.scope) ? wanted : scope.registration.scope;
    event.waitUntil(
      (async () => {
        const open = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const tab = open.find((client) => client.url.startsWith(scope.registration.scope));
        if (tab) {
          await tab.focus();
          await tab.navigate(url);
          return;
        }
        await scope.clients.openWindow(url);
      })(),
    );
  });
};
