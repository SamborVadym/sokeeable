-- Cases for push notifications, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: a player saves this browser's subscription; saving it again (or from another account) moves it, never doubles it
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
do $$
begin
  if not public.save_push_subscription('https://push.example.com/a', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv') then
    raise exception 'not saved';
  end if;
  if public.save_push_subscription('http://push.example.com/a', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv')
    or public.save_push_subscription('https://push.example.com/b', 'short', 'abcdefgh12', 'Europe/Kyiv')
    or public.save_push_subscription('https://push.example.com/b', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Mars/Olympus') then
    raise exception 'a bad value was saved';
  end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.save_push_subscription('https://push.example.com/a', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Warsaw');
select count(*) as mine from public.push_subscriptions;
reset role;
select count(*) as devices, min(user_id::text) as owner, min(tz) as tz from public.push_subscriptions

-- case: FAIL signed-out visitors can't save a subscription
set local role anon;
select public.save_push_subscription('https://push.example.com/a', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv')

-- case: FAIL players can't read the outbox
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select * from public.push_outbox

-- case: FAIL players can't claim notifications (only the sender can)
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.claim_push_batch(10)

-- case: an invitation by nickname reaches a subscribed player, and the creator hears when someone takes up a duel
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
update public.profiles set nickname = 'Olena_K', ui_language = 'uk' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'Taras' where id = '11111111-1111-1111-1111-111111111111';
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, tz) values
  ('11111111-1111-1111-1111-111111111111', 'https://push.example.com/one', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv'),
  ('22222222-2222-2222-2222-222222222222', 'https://push.example.com/two', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_duel() as id, public.create_dice_duel() as dice;
select public.invite_to_duel((select id from duel), 'olena_k');
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select dice from duel));
reset role;
set local role service_role;
select jsonb_path_query_array(public.claim_push_batch(10), '$[*].payload') as sent

-- case: nothing is queued for a player who switched duels off, or who has no device
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
update public.profiles set nickname = 'Olena_K', preferences = '{"notifications": {"duels": false, "streak": true}}' where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set nickname = 'Petro' where id = '33333333-3333-3333-3333-333333333333';
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, tz) values
  ('22222222-2222-2222-2222-222222222222', 'https://push.example.com/two', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.invite_to_duel(public.create_duel(), 'olena_k');
select public.invite_to_duel(public.create_duel(), 'petro');
reset role;
select count(*) as queued from public.push_outbox

-- case: the streak reminder comes at 19:00 on the device's clock, once a day, only with a streak and no game yet today
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222'), ('33333333-3333-3333-3333-333333333333');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, tz) values
  ('11111111-1111-1111-1111-111111111111', 'https://push.example.com/one', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv'),
  ('22222222-2222-2222-2222-222222222222', 'https://push.example.com/two', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv'),
  ('33333333-3333-3333-3333-333333333333', 'https://push.example.com/three', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv');
-- One played the two days before (a 2-day streak); two played yesterday and today; three played only three days ago.
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '1 day', 60, 'paragraphs', true, 40, 40, 95, true),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), now() - interval '2 days', 60, 'paragraphs', true, 40, 40, 95, true),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), now() - interval '1 day', 60, 'paragraphs', true, 40, 40, 95, true),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), now(), 60, 'paragraphs', true, 40, 40, 95, true),
  ('33333333-3333-3333-3333-333333333333', gen_random_uuid(), now() - interval '3 days', 60, 'paragraphs', true, 40, 40, 95, true);
do $$
declare
  evening timestamptz := ((now() at time zone 'Europe/Kyiv')::date + time '19:10') at time zone 'Europe/Kyiv';
begin
  -- The rows above are on days relative to today in Kyiv; the check runs as if it were 16:10, then 19:10 there today.
  if private.queue_streak_reminders(evening - interval '3 hours') <> 0 then
    raise exception 'sent before 19:00';
  end if;
  if private.queue_streak_reminders(evening) <> 1 or private.queue_streak_reminders(evening) <> 0 then
    raise exception 'not exactly one reminder';
  end if;
end $$;
select user_id, data from public.push_outbox

-- case: the sender forgets devices the push service says are gone
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, tz) values
  ('11111111-1111-1111-1111-111111111111', 'https://push.example.com/one', 'BPk0123456789abcdefghijklmnop_-', 'abcdefgh12', 'Europe/Kyiv');
set local role service_role;
select public.forget_push_endpoints(array['https://push.example.com/one']);
reset role;
select count(*) as left from public.push_subscriptions

-- case: the database makes its own key for the sender
do $$
begin
  if (select trigger_key from private.push_settings) !~ '^[0-9a-f]{64}$' then
    raise exception 'no usable key';
  end if;
end $$;

-- case: FAIL players can't read the sender's key
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select trigger_key from private.push_settings
