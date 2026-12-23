import type { SupabaseClient } from '@supabase/supabase-js';
import type { PushBrowser, PushConfig, PushSubscriptionKeys } from '../types/push';
import { keyBytes, subscriptionKeys } from '../utils/push';

/** This browser's subscription for the site, or null (no service worker yet, or not subscribed). */
export const currentSubscription = async (container: ServiceWorkerContainer, config: PushConfig): Promise<PushSubscription | null> => {
  try {
    const registration = await container.getRegistration(config.workerUrl);
    return (await registration?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
};

/** Gives the subscription to the account (again: a device moves to whoever is signed in, with today's time zone). */
export const saveSubscription = async (client: SupabaseClient, keys: PushSubscriptionKeys, timeZone: string): Promise<boolean> => {
  try {
    const { data, error } = await client.rpc('save_push_subscription', { p_endpoint: keys.endpoint, p_p256dh: keys.p256dh, p_auth: keys.auth, p_tz: timeZone });
    return !error && data === true;
  } catch {
    return false;
  }
};

/**
 * Asks for permission (only ever after the player pressed the button), subscribes this browser and saves it.
 * 'on', 'blocked' (the player or the browser said no) or 'failed'.
 */
export const turnOnPush = async (client: SupabaseClient, browser: PushBrowser, config: PushConfig): Promise<'on' | 'blocked' | 'failed'> => {
  try {
    if ((await browser.requestPermission()) !== 'granted') return 'blocked';
    await browser.serviceWorker.register(config.workerUrl);
    const registration = await browser.serviceWorker.ready;
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(config.publicKey) }));
    const keys = subscriptionKeys(subscription.toJSON());
    if (!keys || !(await saveSubscription(client, keys, browser.timeZone))) return 'failed';
    return 'on';
  } catch {
    return 'failed';
  }
};

/** Unsubscribes this browser and removes it from the account; whether it worked. */
export const turnOffPush = async (client: SupabaseClient, container: ServiceWorkerContainer, config: PushConfig): Promise<boolean> => {
  try {
    const subscription = await currentSubscription(container, config);
    if (!subscription) return true;
    const { endpoint } = subscription;
    await subscription.unsubscribe();
    const { error } = await client.from('push_subscriptions').delete().eq('endpoint', endpoint);
    return !error;
  } catch {
    return false;
  }
};
