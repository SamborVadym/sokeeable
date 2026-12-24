-- Cases for every game in the statistics (20261220090000_all_games_stats), run by `npm run test:sql`.
-- Rows are added as the database owner (as the games would have written them); the numbers are then read as the player.

-- case: the profile's days, totals and records count every game's finished results
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
alter table public.word_builder_rounds disable trigger user;
alter table public.typing_tests disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, found_words, played_at) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', array['rot', 'tub'], now() - interval '1 hour'),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), 3, 3, 'trouble', array['rot'], now());
insert into public.typing_tests (user_id, client_id, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy)
values ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 60, 'paragraphs', false, 70, 72, 98);
-- A Traps set of 10 with a right answer counts, an empty run or a set left half way doesn't; a Sentence Builder
-- practice run doesn't.
insert into public.traps_runs (user_id, served, answered, correct, streak, best)
select '11111111-1111-1111-1111-111111111111', array_agg(gen_random_uuid()), 10, 4, 2, 3 from generate_series(1, 10);
insert into public.traps_runs (user_id, served, answered, correct, streak, best)
select '11111111-1111-1111-1111-111111111111', array_agg(gen_random_uuid()), 5, 4, 2, 3 from generate_series(1, 5);
insert into public.traps_runs (user_id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_runs (user_id, served, answered, correct, best)
select '11111111-1111-1111-1111-111111111111', array_agg(gen_random_uuid()), 10, 3, 3 from generate_series(1, 10);
insert into public.sentence_runs (user_id, served, answered, solved, correct, practice) values
  ('11111111-1111-1111-1111-111111111111', array(select gen_random_uuid() from generate_series(1, 10)), 10, 4, 3, false),
  ('11111111-1111-1111-1111-111111111111', array(select gen_random_uuid() from generate_series(1, 2)), 2, 2, 2, true);
-- Two finished Memory Match boards (the faster at a person's pace counts as the record) and one still open.
insert into public.memory_runs (user_id, words, faces, layout, finished_at, ms, paced) values
  ('11111111-1111-1111-1111-111111111111', array['cat','dog','sun','tea','map','egg','box','pen'],
   array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'], array(select generate_series(0, 15)::smallint), now(), 41000, true),
  ('11111111-1111-1111-1111-111111111111', array['cat','dog','sun','tea','map','egg','box','pen'],
   array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'], array(select generate_series(0, 15)::smallint), now(), 20000, false),
  ('11111111-1111-1111-1111-111111111111', array['cat','dog','sun','tea','map','egg','box','pen'],
   array['кіт','пес','сонце','чай','мапа','яйце','коробка','ручка'], array(select generate_series(0, 15)::smallint), null, null, false);
insert into public.picture_runs (user_id, served, options, answered, correct, finished_at, paced)
select '11111111-1111-1111-1111-111111111111', array_agg(word), jsonb_agg(jsonb_build_array(word)), 10, 9, now(), true
from (select word from public.picture_words limit 10) w;
-- A Word Dice round that is over counts (with its words); one still running doesn't yet.
insert into public.dice_runs (user_id, tiles, found, score, started_at, ended) values
  ('11111111-1111-1111-1111-111111111111', public.dice_roll(), array['cat', 'cats'], 9, now() - interval '1 hour', false),
  ('11111111-1111-1111-1111-111111111111', public.dice_roll(), array['dog'], 3, now(), false);
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  totals jsonb := public.my_totals();
  days jsonb := public.my_activity('UTC');
begin
  if totals -> 'games' <> jsonb_build_object('word-builder', 1, 'typing-speed-test', 1, 'english-traps', 1, 'grammar-quiz', 1,
    'sentence-builder', 1, 'memory-match', 2, 'picture-match', 1, 'word-dice', 1) then
    raise exception 'wrong games: %', totals -> 'games';
  end if;
  if (totals ->> 'words_found')::int <> 4 or (totals ->> 'memory_fastest_ms')::int <> 41000 or (totals ->> 'dice_best')::int <> 9
    or (totals ->> 'rounds')::int <> 1 or (totals ->> 'tests')::int <> 1 then
    raise exception 'wrong totals: %', totals;
  end if;
  if (select sum((d ->> 'count')::int) from jsonb_array_elements(days) d) <> 9 then
    raise exception 'wrong days: %', days;
  end if;
end $$;
select 'ok' as counted

-- case: a new player has no games and no records
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  totals jsonb := public.my_totals();
begin
  if totals -> 'games' <> '{}'::jsonb or totals -> 'memory_fastest_ms' <> 'null'::jsonb or totals -> 'dice_best' <> 'null'::jsonb
    or (totals ->> 'words_found')::int <> 0 then
    raise exception 'wrong empty totals: %', totals;
  end if;
end $$;
select 'ok' as empty

-- case: the platform's numbers count every game, and who played any of them in the last day
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
alter table public.word_builder_rounds disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, found_words) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', array['rot', 'tub']);
insert into public.picture_runs (user_id, served, options, answered, correct, finished_at, paced)
select '22222222-2222-2222-2222-222222222222', array_agg(word), jsonb_agg(jsonb_build_array(word)), 10, 10, now(), true
from (select word from public.picture_words limit 10) w;
-- A signed-out Traps run is not anyone's result.
insert into public.traps_runs (user_id, served, answered, correct, streak, best)
select null, array_agg(gen_random_uuid()), 2, 2, 2, 2 from generate_series(1, 2);
insert into public.dice_runs (user_id, tiles, found, score, started_at) values
  ('22222222-2222-2222-2222-222222222222', public.dice_roll(), array['cat'], 3, now() - interval '1 hour');
select public.refresh_platform_stats();
set local role anon;
do $$
declare
  s jsonb := public.platform_summary();
begin
  if (s ->> 'games')::int <> 3 or (s ->> 'words_found')::int <> 3 or (s ->> 'active_today')::int <> 2 or (s ->> 'rounds')::int <> 1 then
    raise exception 'wrong summary: %', s;
  end if;
end $$;
select 'ok' as platform

-- case: FAIL a player reads the internal list of results
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select * from public.played_results('11111111-1111-1111-1111-111111111111')
