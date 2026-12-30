-- Cases for the Guess the Word migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the words are loaded, the word of the day walks through every word, and marks count each letter once
do $$
declare
  total int := (select count(*) from public.guess_words);
begin
  if total < 400 or (select count(*) from public.guess_allowed) < 4000 then
    raise exception 'words: %', total;
  end if;
  if (select count(distinct public.guess_daily_word(date '2026-12-22' + d)) from generate_series(1, total) d) <> total then
    raise exception 'the word of the day repeats before every word came';
  end if;
  if public.guess_daily_word(date '2026-12-23') <> public.guess_daily_word(date '2026-12-23' + total)
    or public.guess_daily_word(date '2020-01-01') is null then
    raise exception 'no cycle';
  end if;
  if public.guess_marks('plate', 'plant') <> 'cccpa' or public.guess_marks('sheep', 'speed') <> 'caccp'
    or public.guess_marks('eerie', 'there') <> 'papac' or public.guess_marks('llama', 'hello') <> 'ppaaa'
    or public.guess_marks('apple', 'apple') <> 'ccccc' then
    raise exception 'marks';
  end if;
  if public.guess_points(1, true) <> 12 or public.guess_points(6, true) <> 2 or public.guess_points(6, false) <> 0 then
    raise exception 'points';
  end if;
end $$;

-- case: a signed-out visitor plays practice: tries are checked, a rejected try doesn't count, and the end shows the word
set local role anon;
create temp table got on commit drop as select public.start_guess_run(false, array['apple']) as reply;
grant select on got to anon;
reset role;
update public.guess_runs set started_at = now() - interval '1 minute';
create temp table key on commit drop as
  select r.id as run, r.word, (select w.word from public.guess_allowed w where w.word <> r.word limit 1) as other,
    public.guess_marks((select w.word from public.guess_allowed w where w.word <> r.word limit 1), r.word) as marks
  from public.guess_runs r;
grant select on key to anon;
set local role anon;
do $$
declare
  r jsonb := (select reply from got);
  run uuid := (select k.run from key k);
  hidden text := (select k.word from key k);
  other text := (select k.other from key k);
  reply jsonb;
begin
  if r ? 'word' or r ->> 'over' <> 'false' or jsonb_array_length(r -> 'guesses') <> 0 or r -> 'daily' <> 'null'::jsonb then
    raise exception 'a bad start: %', r;
  end if;
  if hidden = 'apple' then raise exception 'the tab''s recent word came again'; end if;
  if public.guess_word(run, 'abc') ->> 'reason' <> 'length' then raise exception 'length'; end if;
  if public.guess_word(run, 'qzxvw') ->> 'reason' <> 'unknown' then raise exception 'unknown'; end if;
  reply := public.guess_word(run, upper(other));
  if reply ->> 'ok' <> 'true' or (reply ->> 'tries')::int <> 1 or reply ->> 'marks' <> (select k.marks from key k)
    or reply ->> 'over' <> 'false' then
    raise exception 'a try: %', reply;
  end if;
  if public.guess_word(run, other) ->> 'reason' <> 'repeat' then raise exception 'repeat'; end if;
  reply := public.guess_word(run, hidden);
  if reply ->> 'solved' <> 'true' or reply ->> 'over' <> 'true' or reply ->> 'marks' <> 'ccccc' or (reply ->> 'tries')::int <> 2 then
    raise exception 'found: %', reply;
  end if;
  if public.guess_word(run, other) ->> 'reason' <> 'over' then raise exception 'over'; end if;
  reply := public.finish_guess_run(run);
  if reply ->> 'word' <> hidden or reply ->> 'meaning' is null or reply ->> 'uk' is null or reply ->> 'counted' <> 'false'
    or jsonb_array_length(reply -> 'guesses') <> 2 then
    raise exception 'finish: %', reply;
  end if;
end $$;

-- case: six tries without the word end the round, not found
set local role anon;
select public.start_guess_run();
reset role;
update public.guess_runs set started_at = now() - interval '1 minute';
do $$
declare
  run uuid := (select id from public.guess_runs);
  hidden text := (select r.word from public.guess_runs r);
  reply jsonb;
  w text;
begin
  for w in select a.word from public.guess_allowed a where a.word <> hidden limit 6 loop
    reply := public.guess_word(run, w);
  end loop;
  if reply ->> 'over' <> 'true' or reply ->> 'solved' <> 'false' or (reply ->> 'tries')::int <> 6 then
    raise exception 'six: %', reply;
  end if;
end $$;

-- case: FAIL a round can't be finished while it is on
set local role anon;
select public.start_guess_run();
reset role;
select public.finish_guess_run((select id from public.guess_runs));

-- case: FAIL someone else's run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_guess_run();
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.guess_word((select id from public.guess_runs), 'apple');

-- case: FAIL a player reads the hidden word of their own run
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_guess_run();
set local role authenticated;
select word from public.guess_runs;

-- case: FAIL the words are not readable
set local role anon;
select * from public.guess_words;

-- case: an account plays the word of the day once: the same round comes back, still on or over; End game uses it up
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.start_guess_run(true);
  again jsonb := public.start_guess_run(true);
  reply jsonb;
begin
  if first ->> 'run' <> again ->> 'run' or (first ->> 'number')::int <> public.guess_day_number(public.guess_today())
    or first ->> 'daily' is null then
    raise exception 'daily: % %', first, again;
  end if;
  perform public.end_guess_run((first ->> 'run')::uuid);
  again := public.start_guess_run(true);
  if again ->> 'run' <> first ->> 'run' or again ->> 'over' <> 'true' then raise exception 'used up: %', again; end if;
  reply := public.finish_guess_run((first ->> 'run')::uuid);
  if reply ->> 'ended' <> 'true' or reply ->> 'counted' <> 'false' or reply ->> 'word' <> public.guess_daily_word(public.guess_today()) then
    raise exception 'ended: %', reply;
  end if;
end $$;

-- case: FAIL End game twice
set local role anon;
create temp table got on commit drop as select public.start_guess_run() as reply;
select public.end_guess_run((select (reply ->> 'run')::uuid from got));
select public.end_guess_run((select (reply ->> 'run')::uuid from got));

-- case: counted rounds give league points (fewer tries, more), badges, stats with the streak, and can be deleted
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
-- Yesterday's and today's words of the day found in 2 and 1 tries, a practice word in 4, one not found, one too fast.
insert into public.guess_runs (user_id, word, daily, guesses, started_at, finished_at, solved) values
  ('11111111-1111-1111-1111-111111111111', 'apple', public.guess_today() - 1, array['bread', 'apple'],
    now() - interval '1 day', now() - interval '1 day', true),
  ('11111111-1111-1111-1111-111111111111', 'bread', public.guess_today(), array['bread'], now(), now(), true),
  ('11111111-1111-1111-1111-111111111111', 'chair', null, array['bread', 'apple', 'house', 'chair'], now(), now(), true),
  ('11111111-1111-1111-1111-111111111111', 'house', null, array['bread', 'apple', 'chair', 'ocean', 'water', 'money'], now(), now(), false);
insert into public.guess_runs (user_id, word, guesses, started_at, finished_at, solved, paced) values
  ('11111111-1111-1111-1111-111111111111', 'water', array['water'], now(), now(), true, false);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  stats jsonb := public.my_guess_stats();
  badges jsonb := public.my_achievements();
  today int := public.league_points('11111111-1111-1111-1111-111111111111', date_trunc('week', public.guess_today())::date);
begin
  if (stats ->> 'played')::int <> 4 or (stats ->> 'solved')::int <> 3 or (stats ->> 'sharp')::int <> 2
    or stats -> 'tries' <> '[1, 1, 0, 1, 0, 0]'::jsonb or (stats ->> 'streak')::int <> 2 or (stats ->> 'best_streak')::int <> 2 then
    raise exception 'stats: %', stats;
  end if;
  if (badges ->> 'guess_solved')::int <> 3 or (badges ->> 'guess_sharp')::int <> 2 or (badges ->> 'guess_streak')::int <> 2 then
    raise exception 'badges: %', badges;
  end if;
  -- 12 today plus 6 for the practice word, and 10 yesterday when it was in this week.
  if today not in (18, 28) then
    raise exception 'league points: %', today;
  end if;
  -- The word not found after 6 tries is a result too.
  if (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'guess-the-word') <> 5 then
    raise exception 'played results';
  end if;
  perform public.delete_my_results();
  if (public.my_guess_stats() ->> 'played')::int <> 0 then raise exception 'not deleted'; end if;
end $$;

-- case: a guest's rounds count nowhere: they belong to nobody, and the guest has no stats
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
set local role authenticated;
select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
do $$
declare
  r jsonb := public.start_guess_run(true);
begin
  if public.my_guess_stats() is not null then raise exception 'guest stats'; end if;
  perform public.end_guess_run((r ->> 'run')::uuid);
end $$;
reset role;
do $$
begin
  if exists (select 1 from public.guess_runs where user_id is not null) then raise exception 'a guest''s run kept its user'; end if;
end $$;

-- case: a friend's link (a shared result) skips a group of words: the same groups as the app's wordGroup, and a
-- practice round from it never deals a word of that group, signed out or signed in
do $$
begin
  if public.guess_word_group('plant') <> 13 or public.guess_word_group('apple') <> 3 or public.guess_word_group('house') <> 23 then
    raise exception 'the groups differ from the app''s';
  end if;
  if (select count(distinct public.guess_word_group(w.word)) from public.guess_words w) <> 32 then
    raise exception 'some groups are empty';
  end if;
end $$;
set local role anon;
select public.start_guess_run(false, '{}', 13) from generate_series(1, 40);
reset role;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.start_guess_run(false, '{}', 13) from generate_series(1, 40);
do $$
begin
  if (select count(*) from public.guess_runs) <> 80 then raise exception 'runs: %', (select count(*) from public.guess_runs); end if;
  if exists (select 1 from public.guess_runs r where public.guess_word_group(r.word) = 13) then
    raise exception 'a word of the skipped group came';
  end if;
end $$;

-- case: the word of the day from a friend's link that skips its group is a practice word, never the day's word
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  r jsonb := public.start_guess_run(true, '{}', public.guess_word_group(public.guess_daily_word(public.guess_today())));
begin
  if r -> 'daily' <> 'null'::jsonb or (select r2.word from public.guess_runs r2) = public.guess_daily_word(public.guess_today()) then
    raise exception 'the skipped word of the day came: %', r;
  end if;
  r := public.start_guess_run(true, '{}', (public.guess_word_group(public.guess_daily_word(public.guess_today())) + 1) % 32);
  if r ->> 'daily' is null then raise exception 'another group should still give the word of the day: %', r; end if;
end $$;
