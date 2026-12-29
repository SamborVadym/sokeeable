import type { SupabaseClient } from '@supabase/supabase-js';
import { localTimeZone } from '../utils/utcClock';
import type { Device, VisitKind, VisitPeriod, VisitReport } from '../types/visits';
import { parseVisitReport } from '../utils/visits';

/**
 * Sends one visit row. Never throws and is never awaited by a page: a visit that can't be sent is simply not counted,
 * so the statistics can't slow down or break a game.
 */
export const sendVisit = async (client: SupabaseClient, kind: VisitKind, target: string, device: Device, shared = false): Promise<void> => {
  try {
    await client.rpc('record_visit', { p_kind: kind, p_target: target, p_device: device, p_shared: shared });
  } catch {
    // Not counted.
  }
};

/** Whether the signed-in person is the site's owner; false when it can't be read. */
export const fetchIsSiteOwner = async (client: SupabaseClient): Promise<boolean> => {
  try {
    const { data, error } = await client.rpc('is_site_owner');
    return !error && data === true;
  } catch {
    return false;
  }
};

/** The owner's statistics for the last `days` UTC days (the hours on the owner's own clock): the report, 'denied' for anyone else, or 'error'. */
export const fetchVisitReport = async (client: SupabaseClient, days: VisitPeriod, timeZone = localTimeZone()): Promise<VisitReport | 'denied' | 'error'> => {
  try {
    const { data, error } = await client.rpc('site_visits', { p_days: days, p_tz: timeZone });
    if (error) return error.code === '42501' ? 'denied' : 'error';
    return parseVisitReport(data) ?? 'error';
  } catch {
    return 'error';
  }
};
