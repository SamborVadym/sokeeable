// Sends Sokeeable's waiting push notifications (see supabase/migrations/20261223180000_push_notifications.sql).
// pg_cron calls this every minute while something waits. It takes no input and only sends what the database queued,
// so it is deployed without JWT checks (a call can only make waiting notifications go out sooner).
//
// Secrets (Supabase → Edge Functions → Secrets, set by Vadym, never in the repo): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY
// and VAPID_SUBJECT (a mailto: or https: address push services can contact). SUPABASE_URL and the secret key are given
// to every Edge Function by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

type Item = { endpoint: string; p256dh: string; auth: string; payload: unknown };

const env = (name: string): string => {
  const value = Deno.env.get(name);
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

Deno.serve(async () => {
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
