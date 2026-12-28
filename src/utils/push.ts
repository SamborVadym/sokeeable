import { push as en } from '../locales/en/push';
import { push as uk } from '../locales/uk/push';
import type { DuelGame } from '../types/duelRecord';
import type { Language } from '../types/i18n';
import type { PushEnvironment, PushKinds, PushNotice, PushPayload, PushSubscriptionKeys, PushSupport } from '../types/push';
import { createCatalog } from './catalog';
import { duelRecordPath } from './duelRecord';

const { translate } = createCatalog({ en, uk });

/** iPhone, iPad or iPod (an iPad says it is a Mac, but has a touch screen). */
export const isAppleMobile = ({ userAgent, maxTouchPoints }: Pick<PushEnvironment, 'userAgent' | 'maxTouchPoints'>): boolean =>
  /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);

/** On an iPhone or iPad, Safari offers push only to a site added to the Home Screen and opened from there. */
export const pushSupport = (env: PushEnvironment): PushSupport => {
  if (env.serviceWorker && env.pushManager && env.notification) return 'ready';
  if (isAppleMobile(env) && !env.standalone) return 'homeScreen';
  return 'unsupported';
};

/** A VAPID key (base64url) as the bytes `pushManager.subscribe` takes. */
export const keyBytes = (base64url: string): Uint8Array<ArrayBuffer> => {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64url.length / 4) * 4, '=');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** The parts of a subscription (`subscription.toJSON()`) the server keeps; null when any is missing. */
export const subscriptionKeys = (json: unknown): PushSubscriptionKeys | null => {
  if (!isRecord(json) || !isRecord(json['keys'])) return null;
  const endpoint = text(json['endpoint']);
  const p256dh = text(json['keys']['p256dh']);
  const auth = text(json['keys']['auth']);
  return endpoint && p256dh && auth ? { endpoint, p256dh, auth } : null;
};

/** The saved choice; a kind that is missing or not exactly `false` is on (as the server reads it). */
export const parsePushKinds = (raw: unknown): PushKinds => ({
  duels: !isRecord(raw) || raw['duels'] !== false,
  streak: !isRecord(raw) || raw['streak'] !== false,
});

// Not `parseLanguage` from ./i18n: that loads the whole interface's texts, and the service worker needs only these.
const pushLanguage = (raw: unknown): Language => (raw === 'uk' ? 'uk' : 'en');

const DUEL_GAMES: readonly DuelGame[] = ['word-builder', 'memory-match', 'word-dice', 'swipe-cards'];

const DUEL_KINDS = ['duelInvite', 'duelJoined', 'duelRematch'] as const;

/** A push's data, or null when it is not one the app sends. */
export const parsePushPayload = (raw: unknown): PushPayload | null => {
  if (!isRecord(raw) || !isRecord(raw['data'])) return null;
  const lang = pushLanguage(raw['lang']);
  const data = raw['data'];
  if (raw['kind'] === 'streak') {
    const days = data['days'];
    return typeof days === 'number' && Number.isInteger(days) && days > 0 ? { kind: 'streak', lang, data: { days } } : null;
  }
  const kind = DUEL_KINDS.find((value) => value === raw['kind']);
  if (!kind) return null;
  const game = DUEL_GAMES.find((value) => value === data['game']);
  const id = text(data['id']);
  if (!game || !id) return null;
  return { kind, lang, data: { game, id, name: text(data['name']) } };
};

/** The notification for a push, in the player's language. A duel opens its page; the streak reminder the home page. */
export const pushNotice = (payload: PushPayload): PushNotice => {
  const { lang } = payload;
  if (payload.kind === 'streak') {
    const count = payload.data.days;
    return { title: translate(lang, 'push.streak.title'), body: translate(lang, 'push.streak.body', { count }), path: '', tag: 'streak' };
  }
  const { game, id, name } = payload.data;
  const params = { name: name ?? translate(lang, 'push.someone'), game: translate(lang, `push.game.${game}`) };
  return {
    title: translate(lang, `push.${payload.kind}.title`),
    body: translate(lang, `push.${payload.kind}.body`, params),
    path: duelRecordPath({ id, game }).replace(/^\//, ''),
    tag: `duel-${id}`,
  };
};
