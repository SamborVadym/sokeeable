import type { PushConfig } from '../types/push';

/**
 * Push notifications need the VAPID public key (`VITE_VAPID_PUBLIC_KEY`) and the built service worker, so they are
 * offered only in a production build (the dev server has no sw.js). Null otherwise: the profile then has no Notifications section.
 */
export const readPushConfig = (env: Readonly<Record<string, unknown>>): PushConfig | null => {
  const key = env['VITE_VAPID_PUBLIC_KEY'];
  const base = env['BASE_URL'];
  if (env['PROD'] !== true || typeof key !== 'string' || !/^[A-Za-z0-9_-]{40,}$/.test(key.trim()) || typeof base !== 'string') return null;
  return { publicKey: key.trim(), workerUrl: `${base.endsWith('/') ? base : `${base}/`}sw.js` };
};
