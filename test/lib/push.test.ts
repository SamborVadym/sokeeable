import type { SupabaseClient } from '@supabase/supabase-js';
import { currentSubscription, saveSubscription, turnOffPush, turnOnPush } from '../../src/lib/push';
import type { PushConfig } from '../../src/types/push';

const CONFIG: PushConfig = { publicKey: 'AQID', workerUrl: '/sokeeable/sw.js' };
const JSON_KEYS = { endpoint: 'https://push.test/1', keys: { p256dh: 'p256', auth: 'auth' } };

const subscriptionOf = (json: unknown = JSON_KEYS) => ({ endpoint: 'https://push.test/1', toJSON: () => json, unsubscribe: jest.fn(async () => true) });

const containerWith = ({ existing = null as ReturnType<typeof subscriptionOf> | null, registered = true, fails = false } = {}) => {
  const pushManager = { getSubscription: jest.fn(async () => existing), subscribe: jest.fn(async () => subscriptionOf()) };
  const registration = { pushManager };
  return {
    pushManager,
    container: {
      getRegistration: jest.fn(async () => {
        if (fails) throw new Error('no');
        return registered ? registration : undefined;
      }),
      register: jest.fn(async () => (fails ? Promise.reject(new Error('insecure')) : registration)),
      ready: Promise.resolve(registration),
    } as unknown as ServiceWorkerContainer,
  };
};

const clientWith = (rpc: unknown = { data: true, error: null }, deleted: unknown = { error: null }) => {
  const eq = jest.fn(async () => deleted);
  return {
    eq,
    client: { rpc: jest.fn(async () => rpc), from: jest.fn(() => ({ delete: () => ({ eq }) })) } as unknown as SupabaseClient & { rpc: jest.Mock },
  };
};

describe('currentSubscription', () => {
  it('is the worker’s subscription, or null without a worker or when the browser says no', async () => {
    const existing = subscriptionOf();
    expect(await currentSubscription(containerWith({ existing }).container, CONFIG)).toBe(existing);
    expect(await currentSubscription(containerWith({ registered: false }).container, CONFIG)).toBeNull();
    expect(await currentSubscription(containerWith({ fails: true }).container, CONFIG)).toBeNull();
  });
});

describe('saveSubscription', () => {
  it('saves the keys and the time zone, and reports a refusal or an error', async () => {
    const { client } = clientWith();
    expect(await saveSubscription(client, { endpoint: 'e', p256dh: 'p', auth: 'a' }, 'Europe/Kyiv')).toBe(true);
    expect(client.rpc).toHaveBeenCalledWith('save_push_subscription', { p_endpoint: 'e', p_p256dh: 'p', p_auth: 'a', p_tz: 'Europe/Kyiv' });
    expect(await saveSubscription(clientWith({ data: false, error: null }).client, { endpoint: 'e', p256dh: 'p', auth: 'a' }, 'UTC')).toBe(false);
    const throwing = { rpc: jest.fn(async () => Promise.reject(new Error('offline'))) } as unknown as SupabaseClient;
    expect(await saveSubscription(throwing, { endpoint: 'e', p256dh: 'p', auth: 'a' }, 'UTC')).toBe(false);
  });
});

describe('turnOnPush', () => {
  const browserWith = (container: ServiceWorkerContainer, permission: NotificationPermission = 'granted') => ({
    serviceWorker: container,
    requestPermission: jest.fn(async () => permission),
    timeZone: 'Europe/Kyiv',
  });

  it('asks, registers the worker, subscribes with the VAPID key and saves the device', async () => {
    const { container, pushManager } = containerWith();
    const { client } = clientWith();
    expect(await turnOnPush(client, browserWith(container), CONFIG)).toBe('on');
    expect(container.register).toHaveBeenCalledWith('/sokeeable/sw.js');
    expect(pushManager.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([1, 2, 3]) });
    expect(client.rpc).toHaveBeenCalledWith('save_push_subscription', expect.objectContaining({ p_endpoint: 'https://push.test/1', p_tz: 'Europe/Kyiv' }));
  });

  it('keeps a subscription the browser already has', async () => {
    const { container, pushManager } = containerWith({ existing: subscriptionOf() });
    expect(await turnOnPush(clientWith().client, browserWith(container), CONFIG)).toBe('on');
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it('stops when permission is refused', async () => {
    const { container } = containerWith();
    expect(await turnOnPush(clientWith().client, browserWith(container, 'denied'), CONFIG)).toBe('blocked');
    expect(container.register).not.toHaveBeenCalled();
  });

  it('fails when the browser, the keys or the save fail', async () => {
    expect(await turnOnPush(clientWith().client, browserWith(containerWith({ fails: true }).container), CONFIG)).toBe('failed');
    expect(await turnOnPush(clientWith().client, browserWith(containerWith({ existing: subscriptionOf({}) }).container), CONFIG)).toBe('failed');
    expect(await turnOnPush(clientWith({ data: null, error: { message: 'no' } }).client, browserWith(containerWith().container), CONFIG)).toBe('failed');
  });
});

describe('turnOffPush', () => {
  it('unsubscribes the browser and removes the device from the account', async () => {
    const existing = subscriptionOf();
    const { client, eq } = clientWith();
    expect(await turnOffPush(client, containerWith({ existing }).container, CONFIG)).toBe(true);
    expect(existing.unsubscribe).toHaveBeenCalled();
    expect(eq).toHaveBeenCalledWith('endpoint', 'https://push.test/1');
  });

  it('is done at once without a subscription, and reports a failed removal', async () => {
    expect(await turnOffPush(clientWith().client, containerWith().container, CONFIG)).toBe(true);
    expect(await turnOffPush(clientWith(undefined, { error: { message: 'no' } }).client, containerWith({ existing: subscriptionOf() }).container, CONFIG)).toBe(false);
    const broken = subscriptionOf();
    broken.unsubscribe.mockRejectedValue(new Error('no'));
    expect(await turnOffPush(clientWith().client, containerWith({ existing: broken }).container, CONFIG)).toBe(false);
  });
});
