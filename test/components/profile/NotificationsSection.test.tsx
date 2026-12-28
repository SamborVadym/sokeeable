import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../../../src/App';
import { NotificationsSection } from '../../../src/components/profile/NotificationsSection';
import { useAppStore } from '../../../src/store/appStore';
import type { PushConfig, PushDevice } from '../../../src/types/push';
import { fakeSupabase } from '../../mocks/fakeSupabase';

const CONFIG: PushConfig = { publicKey: 'AQID', workerUrl: '/sw.js' };
const ACCOUNT = { id: 'u1', email: 'olena@example.com' };
const DESKTOP = { serviceWorker: true, pushManager: true, notification: true, userAgent: 'Mozilla/5.0 (X11; Linux x86_64)', maxTouchPoints: 0, standalone: false };

const subscription = (endpoint = 'https://push.test/1') => ({
  endpoint,
  toJSON: () => ({ endpoint, keys: { p256dh: 'p256', auth: 'auth' } }),
  unsubscribe: jest.fn(async () => true),
});

/** A browser that can do push: `existing` is a subscription it already has. */
const deviceWith = ({ existing = null as ReturnType<typeof subscription> | null, permission = 'default' as NotificationPermission, answer = 'granted' as NotificationPermission } = {}): PushDevice => {
  let current = existing;
  const pushManager = {
    getSubscription: async () => current,
    subscribe: async () => {
      current = subscription();
      return current;
    },
  };
  const registration = { pushManager };
  return {
    environment: DESKTOP,
    permission: () => permission,
    browser: {
      serviceWorker: { getRegistration: async () => registration, register: async () => registration, ready: Promise.resolve(registration) } as unknown as ServiceWorkerContainer,
      requestPermission: jest.fn(async () => answer),
      timeZone: 'Europe/Kyiv',
    },
  };
};

const setup = (device: PushDevice, { preferences = {} as Record<string, unknown>, saved = true } = {}) => {
  const fake = fakeSupabase();
  const rpc = jest.fn(async () => ({ data: saved, error: null }));
  const client = { ...fake.client, rpc } as unknown as SupabaseClient;
  useAppStore.getState().setPreferences('u1', preferences);
  render(<NotificationsSection client={client} account={ACCOUNT} config={CONFIG} device={device} />);
  return { fake, rpc, section: screen.getByRole('region', { name: 'Notifications' }) };
};

describe('the Notifications section', () => {
  it('turns notifications on for this device only after the press, then off again', async () => {
    const device = deviceWith();
    const { rpc, section } = setup(device);
    const turnOn = await within(section).findByRole('button', { name: 'Turn on for this device' });
    expect(device.browser?.requestPermission).not.toHaveBeenCalled();
    await userEvent.click(turnOn);
    expect(await within(section).findByText('Notifications are on for this device.')).toBeInTheDocument();
    expect(device.browser?.requestPermission).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('save_push_subscription', expect.objectContaining({ p_endpoint: 'https://push.test/1', p_tz: 'Europe/Kyiv' }));
    await userEvent.click(within(section).getByRole('button', { name: 'Turn off for this device' }));
    expect(await within(section).findByRole('button', { name: 'Turn on for this device' })).toBeInTheDocument();
  });

  it('shows a device that is already on, and gives it to whoever is signed in now', async () => {
    const { rpc, section } = setup(deviceWith({ existing: subscription('https://push.test/old') }));
    expect(await within(section).findByText('Notifications are on for this device.')).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('save_push_subscription', expect.objectContaining({ p_endpoint: 'https://push.test/old' }));
  });

  it('says when the browser blocks notifications, before and after asking', async () => {
    setup(deviceWith({ permission: 'denied' }));
    expect(screen.getByText(/Your browser blocks notifications/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn on for this device' })).not.toBeInTheDocument();
  });

  it('says so when the player refuses in the browser’s question', async () => {
    const { section } = setup(deviceWith({ answer: 'denied' }));
    await userEvent.click(await within(section).findByRole('button', { name: 'Turn on for this device' }));
    expect(await within(section).findByText(/Your browser blocks notifications/)).toBeInTheDocument();
  });

  it('reports a device that can’t be saved', async () => {
    const { section } = setup(deviceWith(), { saved: false });
    await userEvent.click(await within(section).findByRole('button', { name: 'Turn on for this device' }));
    expect(await within(section).findByRole('alert')).toHaveTextContent('That didn’t work. Try again.');
  });

  it('reports a device that can’t be turned off', async () => {
    const existing = subscription();
    existing.unsubscribe.mockRejectedValue(new Error('no'));
    const { section } = setup(deviceWith({ existing }));
    await userEvent.click(await within(section).findByRole('button', { name: 'Turn off for this device' }));
    expect(await within(section).findByRole('alert')).toBeInTheDocument();
  });

  it('saves which kinds the account wants, for every device', async () => {
    const { fake, section } = setup(deviceWith(), { preferences: { theme: 'dark' } });
    const duels = within(section).getByLabelText('Duel invitations and rematches, and when someone takes up my duel');
    expect(duels).toBeChecked();
    await userEvent.click(duels);
    await waitFor(() => expect(duels).not.toBeChecked());
    expect(fake.updates).toContainEqual({ preferences: { theme: 'dark', notifications: { duels: false, streak: true } } });
    await userEvent.click(within(section).getByLabelText(/At 7 pm/));
    expect(fake.updates).toContainEqual({ preferences: { theme: 'dark', notifications: { duels: false, streak: false } } });
  });

  it('reports a choice that can’t be saved', async () => {
    const device = deviceWith();
    const fake = fakeSupabase();
    const client = { ...fake.client, from: () => ({ update: () => ({ eq: async () => ({ error: { message: 'no' } }) }) }) } as unknown as SupabaseClient;
    useAppStore.getState().setPreferences('u1', {});
    render(<NotificationsSection client={client} account={ACCOUNT} config={CONFIG} device={device} />);
    await userEvent.click(screen.getByLabelText(/At 7 pm/));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });

  it('tells an iPhone in Safari to add the site to the Home Screen', () => {
    setup({ environment: { ...DESKTOP, pushManager: false, notification: false, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', maxTouchPoints: 5 }, browser: null, permission: () => 'default' });
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is on the profile page where push is set up, and says when the browser can’t do it', async () => {
    const fake = fakeSupabase({ session: { user: ACCOUNT }, profile: { id: 'u1', english_level: 'beginner', ui_language: 'en', preferences: {}, show_on_leaderboards: true } });
    render(
      <MemoryRouter initialEntries={['/profile']}>
        <App client={fake.client} push={CONFIG} />
      </MemoryRouter>,
    );
    const section = await screen.findByRole('region', { name: 'Notifications' });
    expect(within(section).getByText('This browser can’t show notifications from websites.')).toBeInTheDocument();
  });
});
