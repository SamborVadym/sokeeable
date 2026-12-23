-- Push notifications for players who don't have the site open: a duel invitation (Word Builder's invite by nickname),
-- someone taking up your duel (every duel game), and a streak reminder at 19:00 on the player's device clock when they
-- have a streak and haven't played yet that day (at most one a day).
--
-- How it works: a player who switches notifications on gives this browser's push subscription to
-- save_push_subscription. Events put a row in push_outbox (only for players with a subscription who want that kind).
-- Every minute pg_cron asks the `send-push` Edge Function (supabase/functions/send-push) to send what is waiting, through
-- pg_net, with a key only the database and the function know; the function takes the rows with claim_push_batch (service role only) and sends them with the VAPID key it
-- keeps as a secret. Texts are not in the database: a row carries the kind, the player's language and a few values, and
-- the service worker (src/sw) writes the notification from src/locales.
--
-- Which kinds a player wants live in profiles.preferences.notifications ({ duels, streak }, both on when missing).

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://\S+$' and char_length(endpoint) <= 1000),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_=-]{20,200}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_=-]{8,100}$'),
  -- The device's IANA time zone, for the streak reminder's hour and day.
  tz text not null check (char_length(tz) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id, updated_at desc);

alter table public.push_subscriptions enable row level security;
-- Players see and remove their own devices; adding one goes through save_push_subscription (it checks the values).
create policy "Read own push subscriptions" on public.push_subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Delete own push subscriptions" on public.push_subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.push_subscriptions from anon, authenticated;
grant select (id, endpoint, tz, created_at, updated_at), delete on public.push_subscriptions to authenticated;

-- Notifications waiting to be sent (and, for a day or two, sent ones: the streak reminder's once-a-day rule reads them).
create table public.push_outbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('duelInvite', 'duelJoined', 'streak')),
  data jsonb not null default '{}',
  -- The player's local day, for the streak reminder (one a day).
  day date,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index push_outbox_waiting on public.push_outbox (created_at) where sent_at is null;
create unique index push_outbox_one_streak_a_day on public.push_outbox (user_id, day) where kind = 'streak';

alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon, authenticated;

-- Where pg_cron reaches the sender, and the key it shows the sender, so nobody else can make it run. The key is made
-- here (two random UUIDs) and never leaves the database except to the Edge Function's secret PUSH_TRIGGER_KEY, which Vadym
-- copies from `select trigger_key from private.push_settings;` (the private schema is not served by the API).
create table private.push_settings (
  id boolean primary key default true check (id),
  function_url text not null,
  trigger_key text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into private.push_settings (function_url) values ('https://ieqekxogbvwfxpphauct.supabase.co/functions/v1/send-push');

-- Whether the player wants this kind ('duels' or 'streak') and has a device to send it to.
create function private.push_wanted(p_user uuid, p_kind text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from public.push_subscriptions s where s.user_id = p_user)
    and coalesce((select coalesce(p.preferences -> 'notifications' ->> p_kind, 'true') <> 'false' from public.profiles p where p.id = p_user), false);
$$;

-- Saves (or refreshes) this browser's subscription for the caller. A browser used by another account before moves to
-- the caller. At most 10 devices per player: the oldest go. Reply: true, or false when a value is unusable.
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_tz text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or public.is_guest() then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_endpoint is null or p_endpoint !~ '^https://\S+$' or char_length(p_endpoint) > 1000
    or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_=-]{20,200}$'
    or p_auth is null or p_auth !~ '^[A-Za-z0-9_=-]{8,100}$'
    or p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_tz) then
    return false;
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, tz)
  values (me, p_endpoint, p_p256dh, p_auth, p_tz)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz, updated_at = now();
  delete from public.push_subscriptions s
  where s.user_id = me and s.id not in (
    select k.id from public.push_subscriptions k where k.user_id = me order by k.updated_at desc, k.id desc limit 10
  );
  return true;
end;
$$;

revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Puts a notification in the outbox when the player wants that kind.
create function private.queue_push(p_user uuid, p_kind text, p_data jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_user is not null and private.push_wanted(p_user, case when p_kind = 'streak' then 'streak' else 'duels' end) then
    insert into public.push_outbox (user_id, kind, data) values (p_user, p_kind, p_data);
  end if;
end;
$$;

-- Word Builder: a player invited by nickname hears about it.
create function private.push_duel_invite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.invited is not null and new.invited is distinct from old.invited and new.joined_at is null then
    perform private.queue_push(new.invited, 'duelInvite', jsonb_build_object(
      'game', 'word-builder', 'id', new.id, 'name', public.public_name(new.creator) ->> 'name'));
  end if;
  return null;
end;
$$;

create trigger push_duel_invite after update of invited on public.duels
  for each row execute function private.push_duel_invite();

-- Every duel game: the creator hears that someone took up their duel. The game's id comes from the trigger's argument.
create function private.push_duel_joined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.joined_at is null and new.joined_at is not null and new.creator is not null and new.opponent is not null then
    perform private.queue_push(new.creator, 'duelJoined', jsonb_build_object(
      'game', tg_argv[0], 'id', new.id, 'name', public.public_name(new.opponent) ->> 'name'));
  end if;
  return null;
end;
$$;

create trigger push_duel_joined after update of joined_at on public.duels
  for each row execute function private.push_duel_joined('word-builder');
create trigger push_duel_joined after update of joined_at on public.memory_duels
  for each row execute function private.push_duel_joined('memory-match');
create trigger push_duel_joined after update of joined_at on public.dice_duels
  for each row execute function private.push_duel_joined('word-dice');
create trigger push_duel_joined after update of joined_at on public.swipe_duels
  for each row execute function private.push_duel_joined('swipe-cards');

-- How many days in a row the player played, ending on p_day (0 when not on p_day), in their time zone.
create function private.streak_ending(p_user uuid, p_tz text, p_day date)
returns int
language sql
stable
set search_path = ''
as $$
  with days as (
    select distinct (r.played_at at time zone p_tz)::date as day
    from public.played_results(p_user) r
    where r.played_at > now() - interval '400 days'
  ),
  numbered as (
    select d.day, p_day - d.day as back, row_number() over (order by d.day desc) - 1 as n
    from days d where d.day <= p_day
  )
  select count(*)::int from numbered where back = n;
$$;

-- Hourly: queues the streak reminder for players whose device clock (their newest device) shows 19:00-19:59, who have a
-- streak (played yesterday) and haven't played today, and haven't had today's reminder. p_now is for tests.
create function private.queue_streak_reminders(p_now timestamptz default now())
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  queued int := 0;
  r record;
  today date;
  days int;
begin
  for r in
    select distinct on (s.user_id) s.user_id, s.tz, coalesce(p.ui_language, 'en') as lang
    from public.push_subscriptions s
    join public.profiles p on p.id = s.user_id
    where coalesce(p.preferences -> 'notifications' ->> 'streak', 'true') <> 'false'
    order by s.user_id, s.updated_at desc, s.id desc
  loop
    if extract(hour from p_now at time zone r.tz) <> 19 then
      continue;
    end if;
    today := (p_now at time zone r.tz)::date;
    if private.streak_ending(r.user_id, r.tz, today) > 0 then
      continue;
    end if;
    days := private.streak_ending(r.user_id, r.tz, today - 1);
    if days = 0 then
      continue;
    end if;
    insert into public.push_outbox (user_id, kind, data, day)
    values (r.user_id, 'streak', jsonb_build_object('days', days), today)
    on conflict do nothing;
    if found then
      queued := queued + 1;
    end if;
  end loop;
  return queued;
end;
$$;

-- For the sender only (service role): takes up to p_limit waiting notifications, marks them sent, and returns each
-- with its devices and what the service worker needs: [{ endpoint, p256dh, auth, payload: { kind, lang, data } }].
-- Sent rows older than two days are cleared on the way.
create function public.claim_push_batch(p_limit int default 100)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  taken jsonb;
begin
  delete from public.push_outbox where created_at < now() - interval '2 days';
  with picked as (
    select o.id from public.push_outbox o
    where o.sent_at is null
    order by o.created_at
    limit least(greatest(coalesce(p_limit, 100), 1), 500)
    for update skip locked
  ),
  marked as (
    update public.push_outbox o set sent_at = now() from picked where o.id = picked.id
    returning o.user_id, o.kind, o.data
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
    'payload', jsonb_build_object('kind', m.kind, 'lang', coalesce(p.ui_language, 'en'), 'data', m.data)
  )), '[]'::jsonb) into taken
  from marked m
  join public.push_subscriptions s on s.user_id = m.user_id
  join public.profiles p on p.id = m.user_id;
  return taken;
end;
$$;

revoke execute on function public.claim_push_batch(int) from public, anon, authenticated;
grant execute on function public.claim_push_batch(int) to service_role;

-- For the sender only: forgets devices the push service says are gone (unsubscribed, or the browser was reset).
create function public.forget_push_endpoints(p_endpoints text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_subscriptions where endpoint = any (p_endpoints);
$$;

revoke execute on function public.forget_push_endpoints(text[]) from public, anon, authenticated;
grant execute on function public.forget_push_endpoints(text[]) to service_role;

-- Asks the sender to run when something is waiting. Needs pg_net (on Supabase); elsewhere it does nothing.
create function private.push_kick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.push_outbox where sent_at is null)
    and exists (select 1 from pg_catalog.pg_extension where extname = 'pg_net') then
    execute 'select net.http_post(url := $1, body := ''{}''::jsonb, headers := jsonb_build_object(''Content-Type'', ''application/json'', ''x-push-key'', $2::text))'
      using (select function_url from private.push_settings), (select trigger_key from private.push_settings);
  end if;
end;
$$;

revoke execute on function private.push_wanted(uuid, text) from public, anon, authenticated;
revoke execute on function private.queue_push(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function private.push_duel_invite() from public, anon, authenticated;
revoke execute on function private.push_duel_joined() from public, anon, authenticated;
revoke execute on function private.streak_ending(uuid, text, date) from public, anon, authenticated;
revoke execute on function private.queue_streak_reminders(timestamptz) from public, anon, authenticated;
revoke execute on function private.push_kick() from public, anon, authenticated;

-- Where pg_cron and pg_net are available (on Supabase): send every minute, queue streak reminders on the hour.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
    and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('push-send', '* * * * *', 'select private.push_kick()');
    perform cron.schedule('push-streak', '0 * * * *', 'select private.queue_streak_reminders()');
  else
    raise notice 'pg_cron or pg_net is not available: push notifications are queued but not sent';
  end if;
end;
$$;

select private.record_migration('20261223180000_push_notifications');
