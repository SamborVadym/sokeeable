import { localTimeZone } from '../../src/utils/utcClock';
import type { SupabaseClient } from '@supabase/supabase-js';
import { fetchIsSiteOwner, fetchVisitReport, sendVisit } from '../../src/lib/visits';

const clientWith = (rpc: jest.Mock) => ({ rpc }) as unknown as SupabaseClient;

describe('sendVisit', () => {
  it('sends the row, and swallows any failure', async () => {
    const rpc = jest.fn(async () => ({ data: null, error: null }));
    await sendVisit(clientWith(rpc), 'visit', 'home', 'phone', true);
    expect(rpc).toHaveBeenCalledWith('record_visit', { p_kind: 'visit', p_target: 'home', p_device: 'phone', p_shared: true });
    await expect(sendVisit(clientWith(jest.fn(async () => Promise.reject(new Error('offline')))), 'page', 'stats', 'computer')).resolves.toBeUndefined();
  });
});

describe('fetchIsSiteOwner', () => {
  it('is true only when the database says so', async () => {
    expect(await fetchIsSiteOwner(clientWith(jest.fn(async () => ({ data: true, error: null }))))).toBe(true);
    expect(await fetchIsSiteOwner(clientWith(jest.fn(async () => ({ data: false, error: null }))))).toBe(false);
    expect(await fetchIsSiteOwner(clientWith(jest.fn(async () => ({ data: true, error: { message: 'x' } }))))).toBe(false);
    expect(await fetchIsSiteOwner(clientWith(jest.fn(async () => Promise.reject(new Error('offline')))))).toBe(false);
  });
});

describe('fetchVisitReport', () => {
  it('tells a refusal from a failure', async () => {
    expect(await fetchVisitReport(clientWith(jest.fn(async () => ({ data: null, error: { code: '42501', message: 'not allowed' } }))), 7)).toBe('denied');
    expect(await fetchVisitReport(clientWith(jest.fn(async () => ({ data: null, error: { code: '500', message: 'x' } }))), 7)).toBe('error');
    expect(await fetchVisitReport(clientWith(jest.fn(async () => ({ data: { days: 'x' }, error: null }))), 7)).toBe('error');
    expect(await fetchVisitReport(clientWith(jest.fn(async () => Promise.reject(new Error('offline')))), 7)).toBe('error');
  });

  it('asks for the period', async () => {
    const rpc = jest.fn(async () => ({
      data: { days: [], pages: [], rounds: [], entries: [], devices: [], shared: 0, hours: [] },
      error: null,
    }));
    expect(await fetchVisitReport(clientWith(rpc), 90)).toEqual({ days: [], pages: [], rounds: [], entries: [], devices: [], shared: 0, hours: [] });
    expect(rpc).toHaveBeenCalledWith('site_visits', { p_days: 90, p_tz: localTimeZone() });
  });
});
