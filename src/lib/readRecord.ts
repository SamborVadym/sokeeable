import type { SupabaseClient } from '@supabase/supabase-js';
import type { Read } from '../types/read';

/** Calls a function that returns one record (null: there is none) and parses it. */
export const readRecord = async <T>(client: SupabaseClient, name: string, args: Record<string, unknown>, parse: (data: unknown) => T | null): Promise<Read<T>> => {
  try {
    const { data, error } = await client.rpc(name, args);
    if (error) return 'failed';
    return data === null ? 'missing' : (parse(data) ?? 'failed');
  } catch {
    return 'failed';
  }
};
