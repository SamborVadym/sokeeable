import type { DuelGame } from './duelRecord';
import type { Language } from './i18n';

/** What the app needs to offer push notifications; null where they are not set up (no VAPID key, or the dev server). */
export type PushConfig = {
  /** The VAPID public key (base64url), from `VITE_VAPID_PUBLIC_KEY`. Public by design. */
  publicKey: string;
  /** The service worker's address, at the site's base (its scope). */
  workerUrl: string;
};

/**
 * Whether this browser can get push notifications: `ready`, `homeScreen` (an iPhone or iPad where it works only once the
 * site is added to the Home Screen and opened from there) or `unsupported`.
 */
export type PushSupport = 'ready' | 'homeScreen' | 'unsupported';

/** This device: still being checked, notifications off or on, or blocked in the browser's settings. */
export type PushStatus = 'checking' | 'off' | 'on' | 'blocked';

/** Which notifications the player wants (`profiles.preferences.notifications`); both on unless switched off. */
export type PushKinds = { duels: boolean; streak: boolean };

/** One browser's subscription, as `save_push_subscription` takes it. */
export type PushSubscriptionKeys = { endpoint: string; p256dh: string; auth: string };

/** What the server sends in a push (built by `claim_push_batch`). */
export type PushPayload =
  | { kind: 'duelInvite' | 'duelJoined' | 'duelRematch'; lang: Language; data: { game: DuelGame; id: string; name: string | null } }
  | { kind: 'streak'; lang: Language; data: { days: number } };

/** A notification ready to show: its texts, the page it opens (relative to the site's base) and a tag (one per duel). */
export type PushNotice = { title: string; body: string; path: string; tag: string };

/** What `pushSupport` looks at, read from the browser. */
export type PushEnvironment = {
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  userAgent: string;
  maxTouchPoints: number;
  /** Opened from the Home Screen (`navigator.standalone`, or the `standalone` display mode). */
  standalone: boolean;
};

/** The browser parts that turning push on and off needs. */
export type PushBrowser = {
  serviceWorker: ServiceWorkerContainer;
  requestPermission: () => Promise<NotificationPermission>;
  timeZone: string;
};

/** This browser, as push sees it (tests give stand-ins). */
export type PushDevice = { environment: PushEnvironment; browser: PushBrowser | null; permission: () => NotificationPermission };
