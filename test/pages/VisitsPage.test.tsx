import { localTimeZone } from '../../src/utils/utcClock';
import type { SupabaseClient } from '@supabase/supabase-js';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { App } from '../../src/App';
import { useAppStore } from '../../src/store/appStore';
import { fakeSupabase } from '../mocks/fakeSupabase';

const REPORT = {
  days: [
    { day: '2026-12-22', people: 2, visits: 3, pages: 7, rounds: 2 },
    { day: '2026-12-23', people: 1, visits: 2, pages: 4, rounds: 1 },
  ],
  pages: [
    { key: 'word-builder', count: 6 },
    { key: 'stats', count: 3 },
    { key: 'other', count: 2 },
  ],
  rounds: [{ key: 'word-builder', count: 3 }],
  entries: [{ key: 'home', count: 5 }],
  devices: [
    { key: 'phone', count: 4 },
    { key: 'computer', count: 1 },
  ],
  shared: 2,
  hours: [{ hour: 21, count: 5 }],
};

type Reply = { data: unknown; error: { code?: string; message: string } | null };

/** A client whose database functions answer as given; the owner check and visits answer by default. */
const setUp = ({ signedIn = false, owner = false, report = (): Reply => ({ data: REPORT, error: null }) } = {}) => {
  const fake = fakeSupabase(signedIn ? { session: { user: { id: 'u1', email: 'me@example.com' } } } : {});
  const rpc = jest.fn(async (name: string, _args?: Record<string, unknown>): Promise<Reply> => {
    if (name === 'record_visit') return { data: null, error: null };
    if (name === 'is_site_owner') return { data: owner, error: null };
    if (name === 'site_visits') return report();
    const { data = null, error } = await fake.rpc(name);
    return { data, error };
  });
  return { rpc, client: { ...fake.client, rpc } as unknown as SupabaseClient };
};

const renderAt = (client: SupabaseClient | null, path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App client={client} />
    </MemoryRouter>,
  );

/** The site menu's panel. */
const panel = (): HTMLElement => {
  const element = document.getElementById('site-menu');
  if (!element) throw new Error('no site menu');
  return element;
};

/** The element around a text (a number tile, a section). */
const around = (element: HTMLElement): HTMLElement => {
  if (!element.parentElement) throw new Error('no parent');
  return element.parentElement;
};

const visitCalls = (rpc: jest.Mock) =>
  rpc.mock.calls.filter(([name]) => name === 'record_visit').map(([, args]) => args as Record<string, unknown>);

beforeEach(() => useAppStore.getState().adoptSettings({ language: 'en' }));

describe('counting visits', () => {
  it('counts the visit once per tab with its first page, then each page opened, never the rest of the address', async () => {
    const { rpc, client } = setUp();
    const { unmount } = renderAt(client, '/word-builder/duel/abc?skip=trouble');
    await waitFor(() => expect(visitCalls(rpc)).toHaveLength(2));
    expect(visitCalls(rpc)).toEqual([
      { p_kind: 'visit', p_target: 'word-builder', p_device: 'computer', p_shared: true },
      { p_kind: 'page', p_target: 'word-builder', p_device: 'computer', p_shared: false },
    ]);

    await userEvent.click(screen.getAllByRole('link', { name: 'Games' })[0] as HTMLElement);
    await waitFor(() => expect(visitCalls(rpc)).toHaveLength(3));
    expect(visitCalls(rpc)[2]).toMatchObject({ p_kind: 'page', p_target: 'games' });

    // A reload in the same tab: a page, but not a new visit.
    unmount();
    renderAt(client, '/');
    await waitFor(() => expect(visitCalls(rpc)).toHaveLength(4));
    expect(visitCalls(rpc)[3]).toMatchObject({ p_kind: 'page', p_target: 'home' });
  });

  it('sends nothing from a browser driven by a program', async () => {
    const { rpc, client } = setUp();
    Object.defineProperty(navigator, 'webdriver', { value: true, configurable: true });
    renderAt(client, '/');
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(visitCalls(rpc)).toEqual([]);
    Object.defineProperty(navigator, 'webdriver', { value: false, configurable: true });
  });

  it('names a phone from a small touch screen', async () => {
    const { rpc, client } = setUp();
    const matchMedia = window.matchMedia;
    window.matchMedia = ((query: string) => ({ matches: query === '(pointer: coarse)' })) as unknown as typeof window.matchMedia;
    const width = window.innerWidth;
    window.innerWidth = 390;
    renderAt(client, '/');
    await waitFor(() => expect(visitCalls(rpc)[0]).toMatchObject({ p_device: 'phone', p_shared: false }));
    window.matchMedia = matchMedia;
    window.innerWidth = width;
  });
});

describe('the Visits page', () => {
  it('shows the owner a menu link and the statistics, and changes the period', async () => {
    const { rpc, client } = setUp({ signedIn: true, owner: true });
    renderAt(client, '/');
    // In the bar too (the panel is shut, so this one is the bar's): wide screens have no menu panel.
    expect(await screen.findByRole('link', { name: 'Visits' })).toBeInTheDocument();
    expect(document.getElementById('site-menu')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /menu/i }));
    await userEvent.click(await within(panel()).findByRole('link', { name: 'Visits' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Visits' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Per day' })).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('site_visits', { p_days: 30, p_tz: localTimeZone() });
    const tiles = around(screen.getByText('Visits from shared links'));
    expect(within(tiles).getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Rounds finished').parentElement).toHaveTextContent('3');
    expect(screen.getByText('People (counted each day)').parentElement).toHaveTextContent('3');
    expect(screen.getByRole('columnheader', { name: 'People' })).toBeInTheDocument();
    // Newest day first.
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Dec 23');
    const pages = around(screen.getByRole('heading', { name: 'Pages and games opened' }));
    expect(within(pages).getByText('Word Builder')).toBeInTheDocument();
    expect(within(pages).getByText('Other address')).toBeInTheDocument();
    expect(screen.getByText('Phone')).toBeInTheDocument();
    expect(screen.getByText('21:00')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '7 days' }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('site_visits', { p_days: 7, p_tz: localTimeZone() }));
    expect(screen.getByRole('button', { name: '7 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('says when there is nothing yet', async () => {
    const empty = { days: [], pages: [], rounds: [], entries: [], devices: [], shared: 0, hours: [] };
    const { client } = setUp({ signedIn: true, owner: true, report: () => ({ data: empty, error: null }) });
    renderAt(client, '/visits');
    expect(await screen.findByRole('heading', { name: 'Devices' })).toBeInTheDocument();
    expect(screen.getAllByText('Nothing yet.')).toHaveLength(4);
  });

  it('says when the statistics can’t be read', async () => {
    const { client } = setUp({ signedIn: true, owner: true, report: () => ({ data: null, error: { code: '500', message: 'down' } }) });
    renderAt(client, '/visits');
    expect(await screen.findByRole('alert')).toHaveTextContent('The statistics couldn’t be loaded.');
  });

  it('is not found for another account, and has no menu link for it', async () => {
    const { client } = setUp({ signedIn: true, report: () => ({ data: null, error: { code: '42501', message: 'not allowed' } }) });
    renderAt(client, '/visits');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /menu/i }));
    expect(within(panel()).queryByRole('link', { name: 'Visits' })).not.toBeInTheDocument();
  });

  it.each([
    ['signed out', () => setUp().client],
    ['without Supabase', () => null],
  ])('is not found %s', async (_title, client) => {
    renderAt(client(), '/visits');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });
});
