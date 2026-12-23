-- Cases for the Sentence Builder migration, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- The sentences that migrations load (batch 2) are cleared at the start of each case, so a case sees only the ones it adds.

-- case: the seed loads, and running it twice adds nothing
delete from public.sentences;
\i supabase/seed/sentences.sql
\i supabase/seed/sentences.sql
select count(*) as sentences, count(distinct level) as levels from public.sentences
-- case: FAIL another order that doesn't use the same words
delete from public.sentences;
insert into public.sentences (topic, level, tiles, ending, translation_uk, alternatives)
values ('word-order', 'A1', array['I', 'like', 'green', 'apples'], '.', 'Мені подобаються зелені яблука.', array['I like red apples'])
-- case: FAIL another order that is the main one
delete from public.sentences;
insert into public.sentences (topic, level, tiles, ending, translation_uk, alternatives)
values ('word-order', 'A1', array['I', 'like', 'green', 'apples'], '.', 'Мені подобаються зелені яблука.', array['I like green apples'])
-- case: FAIL a tile with a space in it
delete from public.sentences;
insert into public.sentences (topic, level, tiles, ending, translation_uk)
values ('word-order', 'A1', array['I', 'like', 'green apples'], '.', 'Мені подобаються зелені яблука.')
-- case: FAIL two words only
delete from public.sentences;
insert into public.sentences (topic, level, tiles, ending, translation_uk)
values ('word-order', 'A1', array['I', 'like'], '.', 'Мені подобається.')
-- case: FAIL the same sentence twice, in other case
delete from public.sentences;
insert into public.sentences (topic, level, tiles, ending, translation_uk) values
  ('word-order', 'A1', array['I', 'like', 'green', 'apples'], '.', 'Мені подобаються зелені яблука.'),
  ('word-order', 'A1', array['I', 'LIKE', 'green', 'apples'], '.', 'Мені подобаються зелені яблука.')
-- case: FAIL a signed-out visitor reads the bank (and so the answers) directly
delete from public.sentences;
insert into public.sentences (topic, level, tiles, ending, translation_uk)
values ('word-order', 'A1', array['I', 'like', 'green', 'apples'], '.', 'Мені подобаються зелені яблука.');
set local role anon;
select count(*) from public.sentences
-- case: FAIL a signed-in player reads the bank directly
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select count(*) from public.sentences
-- case: FAIL a signed-in player starts a run by writing it
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (id, topic, level, tiles, ending, translation_uk)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'word-order', 'A1', array['I', 'like', 'green', 'apples'], '.', 'Мені подобаються зелені яблука.');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.sentence_runs (id, user_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111')
-- case: FAIL a signed-in player writes their own best streak
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
update public.sentence_runs set best = 50

-- case: a run hands out the level and the one below, tiles shuffled, without the order or the other right orders
delete from public.sentences;
\i supabase/seed/sentences.sql
set local role anon;
create temp table run on commit drop as select public.start_sentence_run() as id;
grant select on run to anon;
create temp table got on commit drop as select public.next_sentences((select id from run), 'B2', 10) as reply;
grant select on got to anon;
reset role;
select jsonb_array_length(reply) as rows,
  (select bool_and(q ->> 'level' in ('B1', 'B2')) from jsonb_array_elements(reply) q) as in_window,
  (select bool_or(q ? 'alternatives' or q ? 'answer') from jsonb_array_elements(reply) q) as answers_sent,
  (select bool_and(public.sorted_tiles(array(select jsonb_array_elements_text(q -> 'tiles'))) = public.sorted_tiles(s.tiles))
     from jsonb_array_elements(reply) q join public.sentences s on s.id = (q ->> 'id')::uuid) as same_tiles,
  (select bool_or(array(select jsonb_array_elements_text(q -> 'tiles')) = s.tiles)
     from jsonb_array_elements(reply) q join public.sentences s on s.id = (q ->> 'id')::uuid) as any_in_order
from got
-- case: a run builds sentences, keeps the streak of first tries, ranks the best and fills the stats
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set nickname = 'Olena_K';
insert into public.sentences (topic, level, tiles, ending, translation_uk, alternatives)
select case when n % 2 = 0 then 'questions' else 'word-order' end, 'A1', array['w' || n, 'is', 'here'], '.', 'Речення ' || n, array['here is w' || n]
from generate_series(1, 12) n;
create temporary table log (n serial, reply jsonb) on commit drop;
grant all on log, log_n_seq to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run() as id;
grant select on run to postgres;
insert into log (reply) select public.next_sentences((select id from run), 'A1', 5);
reset role;
create temporary table queue on commit drop as
  select (q ->> 'id')::uuid as sentence, array(select jsonb_array_elements_text(q -> 'tiles')) as tiles, k as n
  from log, jsonb_array_elements(log.reply) with ordinality as e(q, k);
grant select on queue to authenticated;
do $$
declare
  run_id uuid := (select id from run);
  -- Sentence 3: wrong, then right. Sentence 4: wrong twice. The others right on the first try (5 by another order).
  plan text[] := array['right', 'right', 'wrong', 'right', 'wrong', 'wrong', 'other', 'right'];
  steps int[] := array[1, 2, 3, 3, 4, 4, 5, 0];
  i int;
  q record;
  words text[];
begin
  for i in 1..7 loop
    select * into q from queue where n = steps[i];
    words := case plan[i]
      when 'right' then (select s.tiles from public.sentences s where s.id = q.sentence)
      when 'other' then string_to_array((select s.alternatives[1] from public.sentences s where s.id = q.sentence), ' ')
      else array['is', (select s.tiles[1] from public.sentences s where s.id = q.sentence), 'here'] end;
    update public.sentence_runs set last_at = last_at - interval '2 seconds', current_at = current_at - interval '5 seconds',
      started_at = started_at - interval '5 seconds' where id = run_id;
    perform set_config('role', 'authenticated', true);
    insert into log (reply) select public.answer_sentence(run_id, q.sentence, words, 4000);
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
set local role authenticated;
select (select string_agg(concat(reply ->> 'correct', '/', reply ->> 'done', '/', reply ->> 'streak'), ',' order by n) from log where n > 1) as replies,
  (select reply -> 'answer' is not null from log where n = 7) as shows_answer,
  (select count(*) from public.sentence_answers) as rows,
  public.my_sentence_stats(120) - 'days' as stats,
  jsonb_array_length(public.my_sentence_stats(120) -> 'days') as days,
  public.leaderboard('sentence-builder', 'all', 0, 0) -> 'top' as board
-- case: league points count sentences right on the first try, not practice runs
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentence_runs (user_id, served, answered, solved, correct, practice) values
  ('11111111-1111-1111-1111-111111111111', array(select gen_random_uuid() from generate_series(1, 10)), 10, 9, 7, false),
  ('11111111-1111-1111-1111-111111111111', array(select gen_random_uuid() from generate_series(1, 5)), 5, 5, 5, true);
select public.league_points('11111111-1111-1111-1111-111111111111', public.kyiv_week()) as points
-- case: a practice run serves only the tricky sentences, and a first-try right one leaves the list
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (id, topic, level, tiles, ending, translation_uk) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'word-order', 'B2', array['one', 'tricky', 'sentence'], '.', 'Одне'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', 'word-order', 'B2', array['two', 'tricky', 'sentence'], '.', 'Два'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3', 'word-order', 'B2', array['three', 'easy', 'sentence'], '.', 'Три');
insert into public.sentence_runs (id, user_id, ended_at) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', now());
insert into public.sentence_answers (user_id, run_id, sentence_id, practice, solved, first_try, ms, answered_at) values
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false, false, false, 9000, now() - interval '2 days'),
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false, true, false, 9000, now() - interval '1 day'),
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', false, false, false, 9000, now() - interval '2 days'),
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', false, true, true, 3000, now() - interval '1 day'),
  ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3', false, true, true, 3000, now() - interval '1 day');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run(true) as id;
select jsonb_path_query_array(public.next_sentences((select id from run), 'A1', 10), '$[*].id') as served,
  jsonb_path_query_array(public.my_sentence_stats() -> 'tricky', '$[*].sentence') as tricky
-- case: FAIL a practice run signed out
delete from public.sentences;
set local role anon;
select public.start_sentence_run(true)
-- case: FAIL a check within a second of the sentence
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (topic, level, tiles, ending, translation_uk) values ('word-order', 'A1', array['I', 'like', 'tea'], '.', 'Я люблю чай.');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run() as id;
create temporary table served on commit drop as select public.next_sentences((select id from run), 'A1', 10) as reply;
select public.answer_sentence((select id from run), ((select reply from served) -> 0 ->> 'id')::uuid, array['I', 'like', 'tea'])
-- case: FAIL words that aren't the sentence's tiles
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (topic, level, tiles, ending, translation_uk) values ('word-order', 'A1', array['I', 'like', 'tea'], '.', 'Я люблю чай.');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run() as id;
create temporary table served on commit drop as select public.next_sentences((select id from run), 'A1', 10) as reply;
reset role;
update public.sentence_runs set last_at = last_at - interval '2 seconds';
set local role authenticated;
select public.answer_sentence((select id from run), ((select reply from served) -> 0 ->> 'id')::uuid, array['I', 'like', 'coffee'])
-- case: FAIL a sentence that wasn't handed out next
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (topic, level, tiles, ending, translation_uk) values ('word-order', 'A1', array['I', 'like', 'tea'], '.', 'Я люблю чай.');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run() as id;
select public.next_sentences((select id from run), 'A1', 10);
select public.answer_sentence((select id from run), 'cccccccc-cccc-cccc-cccc-cccccccccccc', array['I', 'like', 'tea'])
-- case: FAIL new sentences while some are unfinished
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (topic, level, tiles, ending, translation_uk) values ('word-order', 'A1', array['I', 'like', 'tea'], '.', 'Я люблю чай.');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run() as id;
select public.next_sentences((select id from run), 'A1', 10);
select public.next_sentences((select id from run), 'A1', 10)
-- case: FAIL someone else's run
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.sentences (topic, level, tiles, ending, translation_uk) values ('word-order', 'A1', array['I', 'like', 'tea'], '.', 'Я люблю чай.');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_sentence_run() as id;
grant select on run to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.next_sentences((select id from run), 'A1', 10)
-- case: deleting your results takes your sentence runs and answers
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (id, topic, level, tiles, ending, translation_uk) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'word-order', 'A1', array['I', 'like', 'tea'], '.', 'Я люблю чай.');
insert into public.sentence_runs (id, user_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111');
insert into public.sentence_answers (user_id, run_id, sentence_id, practice, solved, first_try, ms)
values ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', false, true, true, 3000);
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.delete_my_results();
select (select count(*) from public.sentence_runs) as runs, (select count(*) from public.sentence_answers) as answers
-- case: batch 2 gives every level 30 sentences, and with the seed every level has 60
select array_agg(level || '=' || n order by level) as batch_2 from (select level, count(*) n from public.sentences group by level) t;
\i supabase/seed/sentences.sql
select array_agg(level || '=' || n order by level) as with_seed from (select level, count(*) n from public.sentences group by level) t
