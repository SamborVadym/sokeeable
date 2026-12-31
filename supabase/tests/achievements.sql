-- Cases for the achievements migration, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- Rows are added as the database owner (as the games would have written them); the counts are then read as the player.

-- case: a new player has every count at zero, and a visitor gets nothing
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  a jsonb := public.my_achievements();
begin
  if a <> jsonb_build_object('results', 0, 'games', 0, 'streak', 0, 'early', 0, 'night', 0, 'photo', 0, 'duel_wins', 0,
    'words', 0, 'long_word', 0, 'daily', 0, 'typing_tests', 0, 'traps_runs', 0, 'grammar_runs', 0, 'typing_wpm', 0, 'typing_perfect', 0, 'traps_best', 0, 'grammar_best', 0,
    'sentences', 0, 'memory_boards', 0, 'memory_clean', 0, 'memory_fastest_ms', null, 'picture_rounds', 0, 'picture_perfect', 0, 'dice_rounds', 0, 'dice_best', 0, 'dice_long', 0, 'swipe_rounds', 0, 'swipe_best', 0, 'swipe_clean', 0,
    'guess_solved', 0, 'guess_sharp', 0, 'guess_streak', 0, 'listen_rounds', 0, 'listen_perfect', 0, 'listen_sentences', 0, 'phrasal_rounds', 0, 'phrasal_perfect', 0, 'phrasal_right', 0,
    'mistakes_fixed', 0, 'irregular_rounds', 0, 'irregular_perfect', 0, 'irregular_verbs', 0, 'groups_rounds', 0, 'groups_perfect', 0, 'groups_found', 0,
    'tense_rounds', 0, 'tense_perfect', 0, 'tense_solved', 0)
    || jsonb_build_object('verb_rounds', 0, 'verb_perfect', 0, 'verb_right', 0) then
    raise exception 'wrong counts: %', a;
  end if;
  perform set_config('request.jwt.claim.sub', '', true);
  if public.my_achievements() is not null then
    raise exception 'counts for nobody';
  end if;
end $$;
select 'ok' as empty

-- case: counts come from the player's own rows: days in a row, hours on the player's clock, games tried, words, checked typing tests
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
-- Three days in a row (the 10th to the 12th), a gap, then one more day: the streak is 3.
-- For a player in Kyiv 05:30 is an early game and 23:10 a late one; by UTC (03:30, 21:10) neither is. The pace check is off, so the times can be set.
alter table public.word_builder_rounds disable trigger user;
alter table public.typing_tests disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, played_at, duration_minutes, min_word_length, big_word, found_words, deferred, daily_date) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-10 03:30+00', 3, 3, 'trouble', '{rot,tub,blue}', true, '2026-12-10'),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-11 12:00+00', 3, 3, 'trouble', '{rot,trouble}', true, null),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-15 12:00+00', 3, 3, 'trouble', '{lob}', false, null),
  -- The daily word of the 10th played again with no word: not a played round (not an early game either).
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-10 03:40+00', 3, 3, 'trouble', '{}', true, '2026-12-10'),
  ('22222222-2222-2222-2222-222222222222', gen_random_uuid(), '2026-12-15 12:00+00', 3, 3, 'trouble', '{rot,tub,blue,bolt}', true, null);
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, deferred) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-12 21:10+00', 30, 'paragraphs', true, 52.7, 53, 100, false),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-12 12:00+00', 30, 'paragraphs', true, 41, 45, 96, false),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-12 13:00+00', 30, 'paragraphs', true, 200, 200, 100, true);
insert into public.traps_runs (user_id, last_at, served, answered, correct, streak, best)
select '11111111-1111-1111-1111-111111111111', '2026-12-12 12:00+00', array_agg(gen_random_uuid()), 12, 12, 12, 12 from generate_series(1, 12);
insert into public.grammar_runs (user_id, last_at, served, answered, correct, best)
select '11111111-1111-1111-1111-111111111111'::uuid, '2026-12-12 12:00+00'::timestamptz, array_agg(gen_random_uuid()), 30, 26, 18 from generate_series(1, 30)
union all
select '22222222-2222-2222-2222-222222222222', now(), array_agg(gen_random_uuid()), 60, 60, 60 from generate_series(1, 60);
update public.profiles set avatar_path = '11111111-1111-1111-1111-111111111111/a.webp' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  a jsonb := public.my_achievements('Europe/Kyiv');
  utc jsonb := public.my_achievements();
begin
  if (utc ->> 'early')::int <> 0 or (utc ->> 'night')::int <> 0 or (utc ->> 'streak')::int <> 3 then
    raise exception 'wrong UTC hours: %', utc;
  end if;
  if public.my_achievements('Not/AZone') <> utc then
    raise exception 'an unknown time zone should count by UTC';
  end if;
  if (a ->> 'results')::int <> 8 or (a ->> 'games')::int <> 4 or (a ->> 'streak')::int <> 3 or (a ->> 'early')::int <> 1
    or (a ->> 'night')::int <> 1 or (a ->> 'photo')::int <> 1 then
    raise exception 'wrong platform counts: %', a;
  end if;
  -- Words from every round, sent later too; the longest word from live rounds only ("trouble" was sent later).
  if (a ->> 'words')::int <> 6 or (a ->> 'long_word')::int <> 3 or (a ->> 'daily')::int <> 1 then
    raise exception 'wrong Word Builder counts: %', a;
  end if;
  -- The 200 wpm test was sent later, so it doesn't count for speed.
  if (a ->> 'typing_wpm')::int <> 52 or (a ->> 'typing_perfect')::int <> 1 then
    raise exception 'wrong typing counts: %', a;
  end if;
  -- Games played: every typing test (sent later too) and every Traps and Grammar run with an answer.
  if (a ->> 'typing_tests')::int <> 3 or (a ->> 'traps_runs')::int <> 1 or (a ->> 'grammar_runs')::int <> 1 then
    raise exception 'wrong games played counts: %', a;
  end if;
  if (a ->> 'traps_best')::int <> 12 or (a ->> 'grammar_best')::int <> 18 then
    raise exception 'wrong streak counts: %', a;
  end if;
end $$;
select 'ok' as counts

-- case: FAIL a visitor reads achievement counts
set local role anon;
select public.my_achievements();
