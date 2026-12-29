-- Cases for the visit statistics, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: visitors send visits, pages and rounds; the owner reads the totals for the day
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into private.site_owners (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.record_visit('visit', 'word-builder', 'phone', true);
select public.record_visit('page', 'word-builder', 'phone');
select public.record_visit('round', 'word-builder', 'phone');
select public.record_visit('visit', 'home', 'computer', false);
select public.record_visit('page', 'home', 'computer');
select public.record_visit('page', 'word-dice', 'computer');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
set local role authenticated;
select public.record_visit('page', 'word-dice', 'tablet');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table report on commit drop as select public.site_visits(7) as r;
reset role;
select jsonb_array_length(r->'days') as days, r->'days'->-1->'visits' as visits, r->'days'->-1->'pages' as pages,
  r->'days'->-1->'rounds' as rounds, r->'pages'->0 as top_page, r->'rounds' as rounds_by_game,
  r->'entries' as entries, r->'devices' as devices, r->'shared' as shared, jsonb_array_length(r->'hours') as hours
from report
-- case: the owner's own visits are not counted, and nothing about a person is kept
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into private.site_owners (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.record_visit('visit', 'home', 'computer', false);
reset role;
select (select count(*) from private.visits) as details, (select count(*) from private.visit_days) as totals,
  (select array_agg(column_name::text order by column_name) from information_schema.columns
   where table_schema = 'private' and table_name = 'visits') as columns
-- case: only a visit can be from a shared link
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.record_visit('page', 'stats', 'phone', true);
reset role;
select shared from private.visits
-- case: over 3,000 rows in an hour, visits are dropped quietly
insert into private.visits (kind, target, device) select 'page', 'home', 'phone' from generate_series(1, 3000);
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.record_visit('visit', 'home', 'phone', false);
reset role;
select (select count(*) from private.visits) as details, (select count(*) from private.visit_days) as totals
-- case: old details are deleted, the daily totals stay
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.record_visit('visit', 'home', 'phone', false);
reset role;
update private.visits set created_at = now() - interval '91 days';
select private.purge_old_visits();
select (select count(*) from private.visits) as details, (select sum(count) from private.visit_days) as totals
-- case: FAIL a visit with an unknown kind
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.record_visit('click', 'home', 'phone', false)
-- case: FAIL a target that is a whole address
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.record_visit('page', '/word-builder/duel/123', 'phone', false)
-- case: FAIL a signed-out visitor reads the statistics
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.site_visits(7)
-- case: FAIL a member who is not the owner reads the statistics
insert into auth.users (id) values ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.site_visits(7)
-- case: FAIL a member reads the visits table directly
set local role authenticated;
select * from private.visits
-- case: FAIL a member makes themselves the owner
insert into auth.users (id) values ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into private.site_owners (user_id) values ('22222222-2222-2222-2222-222222222222')
-- case: FAIL the owner asks for more than a year
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into private.site_owners (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.site_visits(400)
-- case: who is the owner: true for the owner, false for others
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into private.site_owners (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table answers on commit drop as select public.is_site_owner() as owner;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
insert into answers select public.is_site_owner();
reset role;
select array_agg(owner) from answers
-- case: FAIL a signed-out visitor asks who is the owner
set local role anon;
select public.is_site_owner()
-- case: people are counted once a day from a one-way hash; no address is kept
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into private.site_owners (user_id) values ('11111111-1111-1111-1111-111111111111');
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select set_config('request.headers', '{"x-forwarded-for": "203.0.113.7, 10.0.0.1", "user-agent": "Phone UA"}', true);
select public.record_visit('visit', 'home', 'phone', false);
select public.record_visit('page', 'home', 'phone');
select public.record_visit('page', 'word-dice', 'phone');
select set_config('request.headers', '{"x-forwarded-for": "198.51.100.2", "user-agent": "Desk UA"}', true);
select public.record_visit('visit', 'home', 'computer', false);
select set_config('request.headers', '', true);
select public.record_visit('visit', 'home', 'computer', false);
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table report on commit drop as select public.site_visits(1) as r;
reset role;
select r->'days'->0->'people' as people, r->'days'->0->'visits' as visits,
  (select count(*) from private.visit_people) as hashes,
  (select bool_and(hash ~ '^[0-9a-f]{64}$') from private.visit_people) as only_hashes
from report
-- case: the next night the hashes and the day's secret are deleted, the count of people stays
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select set_config('request.headers', '{"x-forwarded-for": "203.0.113.7"}', true);
select public.record_visit('visit', 'home', 'phone', false);
reset role;
update private.visit_people set day = day - 1;
update private.visit_salts set day = day - 1;
update private.visit_days set day = day - 1;
select private.purge_old_visits();
select (select count(*) from private.visit_people) as hashes, (select count(*) from private.visit_salts) as secrets,
  (select sum(count) from private.visit_days where kind = 'person') as people
-- case: FAIL a member reads the day's secret
set local role authenticated;
select * from private.visit_salts

-- case: the hours of the day are in the owner's own time zone, the days are UTC days
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into private.site_owners (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into private.visits (kind, target, device, created_at) values ('visit', 'home', 'phone', date_trunc('day', now()) + interval '1 hour');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
begin
  if public.site_visits(1) -> 'hours' -> 0 ->> 'hour' <> '1' then
    raise exception 'UTC hour expected: %', public.site_visits(1);
  end if;
  if public.site_visits(1, 'Asia/Tokyo') -> 'hours' -> 0 ->> 'hour' <> '10' then
    raise exception 'Tokyo hour expected: %', public.site_visits(1, 'Asia/Tokyo');
  end if;
  if public.utc_today() <> (now() at time zone 'UTC')::date or public.utc_week('2026-12-27 23:00+00') <> '2026-12-21' then
    raise exception 'wrong UTC day or week';
  end if;
end $$;
select 'ok' as hours
