import type { SupabaseClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { currentSubscription, saveSubscription, turnOffPush, turnOnPush } from '../lib/push';
import { realDevice } from '../lib/pushDevice';
import { savePreferences } from '../lib/profiles';
import { useAppStore } from '../store/appStore';
import type { Account } from '../types/auth';
import type { PushConfig, PushDevice, PushKinds, PushStatus } from '../types/push';
import { parsePushKinds, pushSupport, subscriptionKeys } from '../utils/push';

/**
 * The profile's Notifications section: whether this browser can get push notifications, turning them on (the browser
 * asks for permission only after the press) or off for this device, and which kinds the account wants (saved in the
 * profile's preferences, so they apply on every device).
 */
export const usePushNotifications = (client: SupabaseClient, account: Account, config: PushConfig, given?: PushDevice) => {
  const [device] = useState(() => given ?? realDevice());
  const support = pushSupport(device.environment);
  const [status, setStatus] = useState<PushStatus>(() => {
    if (support !== 'ready' || !device.browser) return 'off';
    return device.permission() === 'denied' ? 'blocked' : 'checking';
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const preferences = useAppStore((state) => state.profile.preferences);
  const setPreferences = useAppStore((state) => state.setPreferences);
  const kinds = parsePushKinds(preferences?.['notifications']);
  const browser = device.browser;

  // Is this device already on? If so it is saved again, so it belongs to whoever is signed in now.
  useEffect(() => {
    if (status !== 'checking' || !browser) return;
    let current = true;
    void (async () => {
      const subscription = await currentSubscription(browser.serviceWorker, config);
      const keys = subscription ? subscriptionKeys(subscription.toJSON()) : null;
      if (keys) await saveSubscription(client, keys, browser.timeZone);
      if (current) setStatus(keys ? 'on' : 'off');
    })();
    return () => {
      current = false;
    };
  }, [status, browser, client, config]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    await action();
    setBusy(false);
  };

  const turnOn = () =>
    run(async () => {
      if (!browser) return;
      const result = await turnOnPush(client, browser, config);
      if (result === 'failed') setFailed(true);
      else setStatus(result);
    });

  const turnOff = () =>
    run(async () => {
      if (!browser) return;
      if (await turnOffPush(client, browser.serviceWorker, config)) setStatus('off');
      else setFailed(true);
    });

  const toggleKind = (kind: keyof PushKinds) =>
    run(async () => {
      if (!preferences) return;
      const next = { ...preferences, notifications: { ...kinds, [kind]: !kinds[kind] } };
      if (await savePreferences(client, account.id, next)) setPreferences(account.id, next);
      else setFailed(true);
    });

  return { support, status, busy, failed, kinds, turnOn, turnOff, toggleKind };
};
