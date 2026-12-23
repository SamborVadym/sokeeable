import { realDevice } from '../../src/lib/pushDevice';

describe('realDevice', () => {
  afterEach(() => {
    delete (navigator as { serviceWorker?: unknown }).serviceWorker;
    delete (window as { Notification?: unknown }).Notification;
    delete (window as { PushManager?: unknown }).PushManager;
  });

  it('has no browser part where jsdom, like an old browser, has no service worker or notifications', () => {
    const device = realDevice();
    expect(device.browser).toBeNull();
    expect(device.environment).toMatchObject({ serviceWorker: false, pushManager: false, notification: false, standalone: false });
    expect(device.permission()).toBe('default');
  });

  it('reads the service worker, the permission and the time zone where the browser has them', async () => {
    const container = {};
    Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true });
    const requestPermission = jest.fn(async () => 'granted');
    Object.defineProperty(window, 'Notification', { value: { permission: 'denied', requestPermission }, configurable: true, writable: true });
    Object.defineProperty(window, 'PushManager', { value: function PushManager() {}, configurable: true, writable: true });
    const device = realDevice();
    expect(device.environment).toMatchObject({ serviceWorker: true, pushManager: true, notification: true });
    expect(device.browser?.serviceWorker).toBe(container);
    expect(device.browser?.timeZone).toEqual(expect.any(String));
    expect(await device.browser?.requestPermission()).toBe('granted');
    expect(device.permission()).toBe('denied');
  });
});
