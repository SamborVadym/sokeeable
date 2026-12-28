-- Cases for weekly leagues, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- Typing tests are inserted with the pace check off, so their times can be set: a 90 wpm test at 100% is 30 points.

-- case: points are capped at 300 a day, and rows sent later don't count
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred)
select '11111111-1111-1111-1111-111111111111', gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 hour' + n * interval '1 minute',
  60, 'paragraphs', false, 90, 90, 100, n > 12
from generate_series(1, 15) n;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 day 1 hour', 60, 'paragraphs', false, 90, 90, 100, false),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') - interval '1 hour', 60, 'paragraphs', false, 90, 90, 100, false);
select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as points
-- case: right answers in a Grammar Quiz run are league points (4 right of 5 answered is 4 points)
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_runs (user_id, started_at, served, answered, correct, streak, best)
select '11111111-1111-1111-1111-111111111111', (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 hour',
  array_agg(gen_random_uuid()), 5, 4, 2, 2 from generate_series(1, 5);
select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as points
-- case: players join a group with points; the hidden one sees only their points; the gap to the promotion zone
insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || n)::uuid from generate_series(1, 8) n;
update public.profiles set nickname = 'Player_' || right(id::text, 1);
update public.profiles set show_on_leaderboards = false where id = '00000000-0000-0000-0000-000000000008';
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 hour',
  60, 'paragraphs', false, 30 + n * 3, 30 + n * 3, 100, false
from generate_series(1, 8) n;
set local role authenticated;
create temporary table seen (n int, league jsonb) on commit drop;
do $$ begin
  for i in 1..8 loop
    perform set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000' || i, true);
    insert into seen values (i, public.my_league());
  end loop;
end $$;
select n, league ->> 'points' as points, league ->> 'tier' as tier, league ->> 'place' as place, league ->> 'size' as size,
  league ->> 'promote' as promote, league ->> 'to_promotion' as to_promotion, league ->> 'hidden' as hidden,
  jsonb_array_length(league -> 'group') as shown
from seen where n in (1, 6, 7, 8) order by n
-- case: a finished week moves the top 5 up and the bottom 5 down, and the next week starts at the new tier
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 12) n;
insert into public.league_members (week, user_id, tier, group_no, joined_at)
select public.kyiv_week() - 7, ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, 1, 1, now() - interval '8 days' + n * interval '1 minute'
from generate_series(1, 12) n;
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred)
select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, gen_random_uuid(), ((public.kyiv_week() - 7)::timestamp at time zone 'Europe/Kyiv') + interval '1 hour',
  60, 'paragraphs', false, 100 - n * 5, 100 - n * 5, 100, false
from generate_series(1, 12) n;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred) values
  ('00000000-0000-0000-0000-000000000001', gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 hour', 60, 'paragraphs', false, 60, 60, 100, false),
  ('00000000-0000-0000-0000-000000000012', gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 hour', 60, 'paragraphs', false, 60, 60, 100, false);
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
create temporary table first on commit drop as select public.my_league() as league;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000012', true);
create temporary table last on commit drop as select public.my_league() as league;
reset role;
select (select string_agg(move, ',' order by place) from public.league_history) as moves,
  (select league ->> 'tier' from first) as first_tier_now, (select league -> 'history' -> 0 ->> 'move' from first) as first_move,
  (select league ->> 'tier' from last) as last_tier_now
-- case: FAIL a signed-out visitor reads a league
set local role anon;
select public.my_league()
-- case: FAIL a player adds themselves to a league
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.league_members (week, user_id, tier, group_no) values (public.kyiv_week(), '11111111-1111-1111-1111-111111111111', 3, 1)
-- case: zone sizes follow the tier and the group's size, like Duolingo's (30 players: Bronze 20 up, Silver 15, Gold 10, Sapphire to Pearl 7, Obsidian 5, Diamond 0; 5 down above Bronze)
do $$ begin
  if (select array_agg(public.league_promote_count(t, 30) order by t) from generate_series(0, 9) t) <> array[20, 15, 10, 7, 7, 7, 7, 7, 5, 0] then raise exception 'promote counts'; end if;
  if (select array_agg(public.league_demote_count(t, 30) order by t) from generate_series(0, 9) t) <> array[0, 5, 5, 5, 5, 5, 5, 5, 5, 5] then raise exception 'demote counts'; end if;
  if public.league_promote_count(1, 1) <> 1 or public.league_demote_count(1, 1) <> 0 then raise exception 'one player'; end if;
  if public.league_promote_count(2, 3) <> 1 or public.league_demote_count(2, 3) <> 1 then raise exception 'three players'; end if;
  if public.league_promote_count(0, 3) + public.league_demote_count(0, 3) > 3 then raise exception 'zones overlap'; end if;
  if public.league_move(9, 1, 30, 500) <> 'stay' or public.league_move(0, 30, 30, 1) <> 'stay' or public.league_move(4, 30, 30, 1) <> 'down' then raise exception 'moves'; end if;
  if public.league_move(1, 1, 30, 0) <> 'stay' then raise exception 'no points, no promotion'; end if;
end $$;
-- case: a player climbs past the old Diamond into the new tiers, sees last week's result once, and the one below is told the points to leave the demotion zone
insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid from generate_series(1, 6) n;
update public.profiles set nickname = 'Player_' || right(id::text, 2);
insert into public.league_members (week, user_id, tier, group_no, joined_at)
select public.kyiv_week() - 7, ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, 3, 1, now() - interval '8 days' + n * interval '1 minute'
from generate_series(1, 6) n;
alter table public.typing_tests disable trigger user;
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred)
select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, gen_random_uuid(), ((public.kyiv_week() - 7)::timestamp at time zone 'Europe/Kyiv') + interval '1 hour',
  60, 'paragraphs', false, 100 - n * 5, 100 - n * 5, 100, false
from generate_series(1, 6) n;
-- Of 6 in Sapphire, the top 2 move up and the last one down. This week players 1 and 2 meet again in Ruby.
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred)
select ('00000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, gen_random_uuid(), (public.kyiv_week()::timestamp at time zone 'Europe/Kyiv') + interval '1 hour',
  60, 'paragraphs', false, 90 - n * 15, 90 - n * 15, 100, false
from generate_series(1, 2) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
create temporary table first_look on commit drop as select public.my_league() as league;
select public.see_league_result(public.kyiv_week() - 7);
create temporary table second_look on commit drop as select public.my_league() as league;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
create temporary table two on commit drop as select public.my_league() as league;
reset role;
do $$ begin
  if (select league ->> 'tier' from first_look) <> '4' then raise exception 'player 1 should be in Ruby: %', (select league from first_look); end if;
  if (select league -> 'result' ->> 'move' from first_look) <> 'up' or (select league -> 'result' ->> 'size' from first_look) <> '6' then raise exception 'result: %', (select league -> 'result' from first_look); end if;
  if (select league -> 'result' from second_look) <> 'null'::jsonb then raise exception 'result shown twice'; end if;
  if (select string_agg(move, ',' order by place) from public.league_history) <> 'up,up,stay,stay,stay,down' then raise exception 'moves'; end if;
  if (select league ->> 'tier' from two) <> '4' or (select league ->> 'size' from two) <> '2' then raise exception 'two: %', (select league from two); end if;
  if (select league ->> 'to_promotion' from second_look) is not null or (select league ->> 'to_safety' from second_look) is not null then raise exception 'one: %', (select league from second_look); end if;
  if (select league ->> 'demote' from two) <> '1' or (select (league ->> 'to_safety')::int from two) <> 6 or (select (league ->> 'to_promotion')::int from two) <> 6 then raise exception 'two: %', (select league from two); end if;
  if (select count(*) from public.league_history where seen) <> 1 then raise exception 'only one result seen'; end if;
end $$;
-- case: FAIL a signed-out visitor marks a league result seen
set local role anon;
select public.see_league_result(public.kyiv_week() - 7)

-- case: a solo Word Dice or Swipe Cards round left with End game gives no league points; a duel turn keeps them
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.dice_runs (user_id, duel, ended, tiles, found)
select '11111111-1111-1111-1111-111111111111', d.duel, true,
  array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'], d.found
from (values (false, array['cat','cats']), (true, array['cat'])) as d(duel, found);
insert into public.swipe_runs (user_id, duel, ended, cards, shown, correct, answers)
select '11111111-1111-1111-1111-111111111111', s.duel, true, deck.cards, deck.shown, s.correct, array_fill(true, array[s.correct])
from (values (false, 20), (true, 6)) as s(duel, correct), public.swipe_deal() as deck;
do $$
declare
  points int := public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week());
begin
  if points <> 4 then
    raise exception 'league points: %', points;
  end if;
end $$
