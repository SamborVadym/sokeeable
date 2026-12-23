-- Cases for the grammar quiz migration, run by `npm run test:sql` (see scripts/test-sql.mjs).
-- The bank that migrations load (batch 2) is cleared at the start of each case, so a case sees only the questions it adds.

-- case: a question needs four different options
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
select count(*) from public.grammar_questions
-- case: FAIL a question with a repeated option
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['an','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.')
-- case: FAIL a question with three options
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.')
-- case: FAIL a correct answer that is not one of the four
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 4, 'Перед голосним — an.', 'Use an before a vowel sound.')
-- case: FAIL a level that is not A1 to C1
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'D1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.')
-- case: FAIL a topic that is not a slug
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('Present Perfect!', 'B1', 'I ___ there twice.', array['go','went','have been','am going'], 2, 'Досвід — Present Perfect.', 'Experience takes the present perfect.')
-- case: FAIL the same sentence twice, even with other case and spaces
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
 ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.'),
 ('articles', 'A1', '  i HAVE ___ apple. ', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.')

-- case: FAIL a signed-out visitor reads the questions (and so the answers) directly
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
set local role anon;
select count(*) from public.grammar_questions
-- case: FAIL a signed-in player adds a question
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.')
-- case: FAIL a signed-in player changes a question
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
update public.grammar_questions set correct_index = 0
-- case: FAIL a signed-out visitor adds a question
delete from public.grammar_questions;
set local role anon;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.')

-- case: a run hands out questions from the level and the one below, only active ones, without their answers
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en, active)
select 't' || n, (array['A1','A2','B1','B2','C1'])[1 + n % 5], 'Question number ' || n || ' ___', array['a','b','c','d'], n % 4, 'Правило ' || n, 'Rule ' || n, n % 7 <> 0
from generate_series(1, 60) as n;
set local role anon;
create temp table run on commit drop as select public.start_grammar_run() as id;
grant select on run to anon;
create temp table got on commit drop as select public.next_grammar_questions((select id from run), 'B2', 10) as reply;
grant select on got to anon;
select jsonb_array_length(reply) as rows,
  (select bool_and(q ->> 'level' in ('B1', 'B2')) from jsonb_array_elements(reply) q) as in_window,
  (select bool_or(q ? 'correct_index' or q ? 'explanation_uk') from jsonb_array_elements(reply) q) as answers_sent
from got
-- case: a run never hands out more than 20 at a time, or a hidden question
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en, active)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['a','b','c','d'], 0, 'Правило ' || n, 'Rule ' || n, n % 2 = 0
from generate_series(1, 60) as n;
set local role anon;
create temp table run on commit drop as select public.start_grammar_run() as id;
grant select on run to anon;
create temp table got on commit drop as select public.next_grammar_questions((select id from run), 'A1', 100) as reply;
grant select on got to anon;
select jsonb_array_length(reply) as capped,
  (select count(*) from jsonb_array_elements(reply) q where q ->> 'prompt' = 'Question number 1 ___') as hidden_ones
from got
-- case: a level with too few questions is topped up from the nearest ones
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
 ('t1', 'C1', 'Only C1 one ___', array['a','b','c','d'], 0, 'Правило 1', 'Rule 1'),
 ('t2', 'B2', 'Only B2 one ___', array['a','b','c','d'], 0, 'Правило 2', 'Rule 2'),
 ('t3', 'A1', 'Only A1 one ___', array['a','b','c','d'], 0, 'Правило 3', 'Rule 3');
set local role anon;
create temp table run on commit drop as select public.start_grammar_run() as id;
grant select on run to anon;
select array_agg(q ->> 'level' order by q ->> 'level') as levels from jsonb_array_elements(public.next_grammar_questions((select id from run), 'C1', 3)) q
-- case: FAIL an unknown level
delete from public.grammar_questions;
set local role anon;
create temp table run on commit drop as select public.start_grammar_run() as id;
grant select on run to anon;
select public.next_grammar_questions((select id from run), 'Z9', 10)
-- case: a signed-in player gets questions they have not seen first, and they are recorded
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['a','b','c','d'], 0, 'Правило ' || n, 'Rule ' || n
from generate_series(1, 20) as n;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temp table first_run on commit drop as select public.start_grammar_run() as id;
create temp table first_round on commit drop as select (q ->> 'id')::uuid as id from jsonb_array_elements(public.next_grammar_questions((select id from first_run), 'A1', 10)) q;
create temp table second_run on commit drop as select public.start_grammar_run() as id;
create temp table second_round on commit drop as select (q ->> 'id')::uuid as id from jsonb_array_elements(public.next_grammar_questions((select id from second_run), 'A1', 10)) q;
reset role;
select (select count(*) from first_round) as first_count,
       (select count(*) from second_round where id in (select id from first_round)) as repeated,
       (select count(*) from public.grammar_seen) as recorded
-- case: a signed-out visitor's quiz is not recorded
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
set local role anon;
create temp table run on commit drop as select public.start_grammar_run() as id;
grant select on run to anon;
create temp table served on commit drop as select public.next_grammar_questions((select id from run), 'A1', 10) as reply;
reset role;
select jsonb_array_length((select reply from served)) as served, (select count(*) from public.grammar_seen) as recorded
-- case: FAIL a player reads what others have seen
delete from public.grammar_questions;
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
set local role authenticated;
select * from public.grammar_seen

-- case: a signed-in player reports a mistake
delete from public.grammar_questions;
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.grammar_question_reports (question_id, reason, comment) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'typo', 'Looks wrong');
reset role;
select user_id, reason from public.grammar_question_reports
-- case: FAIL a report in someone else's name
delete from public.grammar_questions;
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.grammar_question_reports (question_id, user_id, reason) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '22222222-2222-2222-2222-222222222222', 'typo')
-- case: FAIL a second report of the same question by the same person
delete from public.grammar_questions;
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.grammar_question_reports (question_id, reason) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'typo');
insert into public.grammar_question_reports (question_id, reason) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'other')
-- case: FAIL a report with an unknown reason
delete from public.grammar_questions;
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.grammar_question_reports (question_id, reason) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'rude')
-- case: FAIL a signed-out visitor sends a report
delete from public.grammar_questions;
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
set local role anon;
insert into public.grammar_question_reports (question_id, reason) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'typo')
-- case: FAIL a player reads the reports
delete from public.grammar_questions;
set local role authenticated;
select * from public.grammar_question_reports
-- case: a run checks each answer, carries the streak into the next set and ranks the best streak
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set nickname = 'Olena_K';
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['wrong','right','other','more'], 1, 'Пояснення.', 'Explanation.' from generate_series(1, 12) n;
create temporary table log (n serial, reply jsonb) on commit drop;
grant all on log, log_n_seq to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_grammar_run() as id;
grant select on run to postgres;
insert into log (reply) select public.next_grammar_questions((select id from run), 'A1', 10);
reset role;
create temporary table queue on commit drop as
  select (q ->> 'id')::uuid as question, k as n from log, jsonb_array_elements(log.reply) with ordinality as e(q, k);
grant select on queue to authenticated;
do $$
declare
  i int;
  run_id uuid := (select id from run);
begin
  for i in 1..10 loop
    update public.grammar_runs set last_at = last_at - interval '2 seconds', started_at = started_at - interval '5 seconds' where id = run_id;
    perform set_config('role', 'authenticated', true);
    insert into log (reply) select public.answer_grammar(run_id, (select question from queue where n = i), case when i = 4 then 'wrong' else 'right' end);
    perform set_config('role', 'postgres', true);
  end loop;
end $$;
select (select reply -> 0 ? 'correct_index' from log where n = 1) as answers_sent,
  (select string_agg(reply ->> 'streak', ',' order by n) from log where n between 2 and 11) as streaks,
  (select reply ->> 'answer' from log where n = 5) as right_answer,
  (select reply ->> 'explanation_en' from log where n = 5) as rule_en,
  public.leaderboard('grammar-quiz', 'all', 0, 0) -> 'top' as board
-- case: FAIL an answer within a second of the question
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['wrong','right','other','more'], 1, 'Пояснення.', 'Explanation.' from generate_series(1, 12) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_grammar_run() as id;
create temporary table served on commit drop as select public.next_grammar_questions((select id from run), 'A1', 10) as reply;
select public.answer_grammar((select id from run), ((select reply from served) -> 0 ->> 'id')::uuid, 'right')
-- case: a streak answered faster than a person reads does not rank
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['wrong','right','other','more'], 1, 'Пояснення.', 'Explanation.' from generate_series(1, 12) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_grammar_run() as id;
create temporary table served on commit drop as select public.next_grammar_questions((select id from run), 'A1', 10) as reply;
reset role;
update public.grammar_runs set last_at = last_at - interval '2 seconds';
set local role authenticated;
select public.answer_grammar((select id from run), ((select reply from served) -> 0 ->> 'id')::uuid, 'right') ->> 'streak' as streak,
  (public.my_grammar_stats() ->> 'best')::int as best
-- case: FAIL a question that wasn't handed out next
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'articles', 'A1', 'One ___', array['a','an','the','two'], 1, 'Пояснення правила.', 'Explanation of the rule.');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_grammar_run() as id;
select public.next_grammar_questions((select id from run), 'A1', 10);
select public.answer_grammar((select id from run), 'cccccccc-cccc-cccc-cccc-cccccccccccc', 'an')
-- case: FAIL new questions while some are unanswered
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['wrong','right','other','more'], 1, 'Пояснення правила.', 'Explanation of the rule.' from generate_series(1, 12) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_grammar_run() as id;
select public.next_grammar_questions((select id from run), 'A1', 10);
select public.next_grammar_questions((select id from run), 'A1', 10)
-- case: FAIL someone else's run
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 't' || n, 'A1', 'Question number ' || n || ' ___', array['wrong','right','other','more'], 1, 'Пояснення правила.', 'Explanation of the rule.' from generate_series(1, 12) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table run on commit drop as select public.start_grammar_run() as id;
grant select on run to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.next_grammar_questions((select id from run), 'A1', 10)
-- case: FAIL a player writes their own best streak
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.grammar_runs (user_id, best, correct, answered) values ('11111111-1111-1111-1111-111111111111', 1, 1, 1)

-- case: batch 2 gives every level 30 questions, and with batch 1 every level has 50 different ones
select array_agg(level || '=' || n order by level) as batch_2 from (select level, count(*) n from public.grammar_questions group by level) t;
\i supabase/seed/grammar_questions_01.sql
select array_agg(level || '=' || n order by level) as with_batch_1,
  (select count(distinct lower(btrim(prompt))) from public.grammar_questions) as different
from (select level, count(*) n from public.grammar_questions group by level) t
