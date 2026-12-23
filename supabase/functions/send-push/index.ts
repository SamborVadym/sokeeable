// Sends Sokeeable's waiting push notifications (see supabase/migrations/20261223180000_push_notifications.sql).
// pg_cron calls this every minute while something waits. It is deployed without JWT checks (the database has no JWT to
// send); instead every call must carry the `x-push-key` header the database sends, equal to the PUSH_TRIGGER_KEY secret.
// Any other call, or any call while a secret is missing, is refused before anything is read or sent.
//
// Secrets (Supabase → Edge Functions → Secrets, set by Vadym, never in the repo): PUSH_TRIGGER_KEY (copied from
// `select trigger_key from private.push_settings;`), VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (a mailto: or
// https: address push services can contact). SUPABASE_URL and the secret key are given
// to every Edge Function by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Item = { endpoint: string; p256dh: string; auth: string; payload: unknown };

/** A secret, without the spaces or line break a paste into the dashboard can leave around it. */
const env = (name: string): string => {
  const value = Deno.env.get(name)?.trim();
  if (!value) throw new Error(`missing ${name}`);
  return value;
};

/** The legacy service role key, else the first of the new secret keys. */
const secretKey = (): string => {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const keys = JSON.parse(env('SUPABASE_SECRET_KEYS')) as Record<string, string>;
  const first = Object.values(keys)[0];
  if (!first) throw new Error('no secret key');
  return first;
};

/** The same text, compared in constant time. */
const sameKey = (given: string, expected: string): boolean => {
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let index = 0; index < b.length; index += 1) diff |= (a[index] ?? 0) ^ (b[index] ?? 0);
  return diff === 0;
};

const refuse = (status: number, error: string) => new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (request) => {
  const secret = (name: string) => Deno.env.get(name)?.trim() ?? '';
  const expected = secret('PUSH_TRIGGER_KEY');
  if (expected.length < 32) return refuse(503, 'not set up');
  if (!sameKey(request.headers.get('x-push-key')?.trim() ?? '', expected)) return refuse(401, 'not allowed');
  if (!secret('VAPID_PUBLIC_KEY') || !secret('VAPID_PRIVATE_KEY') || !secret('VAPID_SUBJECT')) return refuse(503, 'not set up');
  webpush.setVapidDetails(env('VAPID_SUBJECT'), env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const db = createClient(env('SUPABASE_URL'), secretKey(), { auth: { persistSession: false } });
  let sent = 0;
  const gone: string[] = [];
  // A few batches at most per call; anything left goes on the next minute's call.
  for (let batch = 0; batch < 5; batch += 1) {
    const { data, error } = await db.rpc('claim_push_batch', { p_limit: 100 });
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    const items = (data ?? []) as Item[];
    if (items.length === 0) break;
    await Promise.all(
      items.map(async (item) => {
        try {
          await webpush.sendNotification(
            { endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth } },
            JSON.stringify(item.payload),
            // A reminder that arrives a day late is no use.
            { TTL: 6 * 60 * 60, urgency: 'normal' },
          );
          sent += 1;
        } catch (failure) {
          const status = (failure as { statusCode?: number }).statusCode;
          // 404 and 410: the browser dropped this subscription, so it is forgotten.
          if (status === 404 || status === 410) gone.push(item.endpoint);
        }
      }),
    );
  }
  if (gone.length > 0) await db.rpc('forget_push_endpoints', { p_endpoints: gone });
  return new Response(JSON.stringify({ sent, gone: gone.length }), { headers: { 'Content-Type': 'application/json' } });
});
