-- Cases for My mistakes, run by `npm run test:sql` (see scripts/test-sql.mjs). A case passes when it raises nothing, so
-- each check is an `assert` in a DO block. Every call in a case shares one clock, so a case moves a round's times back
-- (as the owner) before each answer. The banks that migrations load are cleared first, so a case sees only what it adds.

-- case: a wrong answer in English Traps or Grammar Quiz is a mistake, a right one later puts it right
delete from public.traps; delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.traps (id, topic, level, prompt, options, correct_index, explanation_uk, example_en) values
  ('00000000-0000-0000-0000-0000000000a1', 'calque', 'A2', 'Trap one ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
  ('00000000-0000-0000-0000-0000000000b1', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into public.traps_runs (id, user_id, served) values
  ('00000000-0000-0000-0000-00000000f001', '11111111-1111-1111-1111-111111111111', array['00000000-0000-0000-0000-0000000000a1'::uuid, '00000000-0000-0000-0000-0000000000a1'::uuid]);
insert into public.grammar_runs (id, user_id, served) values
  ('00000000-0000-0000-0000-00000000f002', '11111111-1111-1111-1111-111111111111', array['00000000-0000-0000-0000-0000000000b1'::uuid]);
update public.traps_runs set answered = 1 where id = '00000000-0000-0000-0000-00000000f001';
update public.grammar_runs set answered = 1 where id = '00000000-0000-0000-0000-00000000f002';
do $$ begin
  assert (select count(*) from public.mistakes) = 2, 'both wrong answers are mistakes';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$ begin
  assert (public.my_mistakes() ->> 'total')::int = 2, 'my_mistakes counts them';
  assert (public.my_mistakes() ->> 'english-traps')::int = 1, 'one from Traps';
end $$;
reset role;
update public.traps_runs set answered = 2, correct = 1 where id = '00000000-0000-0000-0000-00000000f001';
do $$ begin
  assert (select count(*) from public.mistakes where game = 'english-traps') = 0, 'a right answer puts the trap right';
  assert (select count(*) from public.mistakes where game = 'grammar-quiz') = 1, 'the grammar mistake stays';
end $$;

-- case: signed-out runs and guests have no mistakes
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
update public.profiles set is_guest = true;
insert into public.traps (id, topic, level, prompt, options, correct_index, explanation_uk, example_en) values
  ('00000000-0000-0000-0000-0000000000a1', 'calque', 'A2', 'Trap one ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.');
insert into public.traps_runs (id, user_id, served) values
  ('00000000-0000-0000-0000-00000000f001', null, array['00000000-0000-0000-0000-0000000000a1'::uuid]),
  ('00000000-0000-0000-0000-00000000f002', '11111111-1111-1111-1111-111111111111', array['00000000-0000-0000-0000-0000000000a1'::uuid]);
update public.traps_runs set answered = 1;
do $$ begin
  assert (select count(*) from public.mistakes) = 0, 'no mistakes for visitors or guests';
end $$;

-- case: Sentence Builder answers missed on the first try are mistakes, right on the first try puts them right
delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.sentences (id, topic, level, tiles, ending, translation_uk) values
  ('00000000-0000-0000-0000-0000000000c1', 'word-order', 'A1', array['she', 'lives', 'here'], '.', 'Вона живе тут.');
insert into public.sentence_runs (id, user_id, served) values
  ('00000000-0000-0000-0000-00000000f003', '11111111-1111-1111-1111-111111111111', array['00000000-0000-0000-0000-0000000000c1'::uuid]);
insert into public.sentence_answers (user_id, run_id, sentence_id, practice, solved, first_try, ms) values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-0000000000c1', false, true, false, 4000);
do $$ begin
  assert (select misses from public.mistakes where game = 'sentence-builder') = 1, 'a second-try sentence is a mistake';
end $$;
insert into public.sentence_answers (user_id, run_id, sentence_id, practice, solved, first_try, ms) values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000f003', '00000000-0000-0000-0000-0000000000c1', true, true, true, 3000);
do $$ begin
  assert (select count(*) from public.mistakes) = 0, 'right on the first try (practice too) puts it right';
end $$;

-- case: a round deals up to ten mistakes without answers, checks them, and a finished round counts
delete from public.grammar_questions; delete from public.traps; delete from public.sentences;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (topic, level, prompt, options, correct_index, explanation_uk, explanation_en)
select 'articles', 'A1', 'Question number ' || n || ' ___', array['a','b','c','right'], 3, 'Правило ' || n, 'Rule ' || n from generate_series(1, 11) as n;
insert into public.sentences (id, topic, level, tiles, ending, translation_uk) values
  ('00000000-0000-0000-0000-0000000000c1', 'word-order', 'A1', array['she', 'lives', 'here'], '.', 'Вона живе тут.');
-- The sentence was missed longest ago, so it comes first; one question waits for the next round.
insert into public.mistakes (user_id, game, item_id, missed_at)
select '11111111-1111-1111-1111-111111111111', 'grammar-quiz', q.id, now() - interval '1 hour' from public.grammar_questions q;
insert into public.mistakes (user_id, game, item_id, missed_at) values
  ('11111111-1111-1111-1111-111111111111', 'sentence-builder', '00000000-0000-0000-0000-0000000000c1', now() - interval '2 hours');
create temporary table log (n serial, reply jsonb) on commit drop;
grant all on log, log_n_seq to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into log (reply) select public.start_mistake_run();
reset role;
do $$
declare
  i int;
  run_id uuid := ((select reply from log where n = 1) ->> 'run')::uuid;
  item jsonb := (select reply from log where n = 1) -> 'item';
begin
  for i in 1..10 loop
    update public.mistake_runs set last_at = last_at - interval '3 seconds', started_at = started_at - interval '3 seconds' where id = run_id;
    perform set_config('role', 'authenticated', true);
    if item ->> 'kind' = 'order' then
      insert into log (reply) select public.answer_mistake(run_id, null, array['she', 'lives', 'here']);
    else
      insert into log (reply) select public.answer_mistake(run_id, case when i = 3 then 'a' else 'right' end);
    end if;
    perform set_config('role', 'postgres', true);
    item := (select reply from log order by n desc limit 1) -> 'next';
  end loop;
end $$;
do $$
declare
  first jsonb := (select reply from log where n = 1);
  last jsonb := (select reply from log order by n desc limit 1);
begin
  assert (first ->> 'total')::int = 10 and (first ->> 'left')::int = 12, 'ten of twelve dealt';
  assert first -> 'item' ->> 'game' = 'sentence-builder', 'the oldest mistake first';
  assert not (first -> 'item' ? 'translation' or first::text like '%"words"%'), 'no answer in the question';
  assert (select reply ->> 'answer' from log where n = 4) = 'right', 'a wrong choice shows the right option';
  assert (select reply ? 'explanation_en' from log where n = 4), 'and its explanation';
  assert (last ->> 'over')::boolean and (last ->> 'counted')::boolean, 'the round is over and counts';
  assert (last ->> 'points')::int = 9 and (last ->> 'right')::int = 9, 'nine put right';
  assert (last ->> 'left')::int = 3, 'the missed one and the two not dealt are left';
  assert (select count(*) from public.mistakes where practised_at is not null) = 1, 'the missed one waits for later';
  assert (select count(*) from public.played_results('11111111-1111-1111-1111-111111111111') where game = 'my-mistakes') = 1, 'a played result';
  assert public.league_points('11111111-1111-1111-1111-111111111111',
    (date_trunc('week', now() at time zone 'Europe/Kyiv'))::date) = 9, 'nine league points';
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$ begin
  assert (public.my_achievements() ->> 'mistakes_fixed')::int = 9, 'the badge counts them';
  assert (public.start_mistake_run() -> 'item' ->> 'pos')::int = 1, 'a next round starts';
end $$;

-- case: End game closes a round, which counts nowhere; no mistakes means no round
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
  ('00000000-0000-0000-0000-0000000000b1', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.'),
  ('00000000-0000-0000-0000-0000000000b2', 'articles', 'A1', 'She is ___ honest woman.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into public.mistakes (user_id, game, item_id) values
  ('11111111-1111-1111-1111-111111111111', 'grammar-quiz', '00000000-0000-0000-0000-0000000000b1'),
  ('11111111-1111-1111-1111-111111111111', 'grammar-quiz', '00000000-0000-0000-0000-0000000000b2');
create temporary table run on commit drop as select null::uuid as id;
grant all on run to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
update run set id = (public.start_mistake_run() ->> 'run')::uuid;
reset role;
update public.mistake_runs set last_at = last_at - interval '3 seconds', started_at = started_at - interval '3 seconds';
set local role authenticated;
select public.answer_mistake((select id from run), 'an');
select public.end_mistake_run((select id from run));
reset role;
do $$ begin
  assert (select ended from public.mistake_runs), 'ended';
  assert (select count(*) from public.played_results(null) where game = 'my-mistakes') = 0, 'not a result';
  assert (select count(*) from public.mistakes) = 1, 'the answered one is put right all the same';
end $$;
delete from public.mistakes;
set local role authenticated;
do $$ begin
  assert public.start_mistake_run() is null, 'nothing to deal';
end $$;

-- case: a hidden question is not dealt or counted
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en, active) values
  ('00000000-0000-0000-0000-0000000000b1', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.', false);
insert into public.mistakes (user_id, game, item_id) values ('11111111-1111-1111-1111-111111111111', 'grammar-quiz', '00000000-0000-0000-0000-0000000000b1');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$ begin
  assert (public.my_mistakes() ->> 'total')::int = 0, 'not counted';
  assert public.start_mistake_run() is null, 'not dealt';
end $$;

-- case: FAIL a signed-out visitor starts a round
set local role anon;
select public.start_mistake_run()
-- case: FAIL a signed-in player reads another player's mistakes count through the table
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.mistakes (user_id, game, item_id) values ('22222222-2222-2222-2222-222222222222', 'grammar-quiz', gen_random_uuid());
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$ begin
  if (select count(*) from public.mistakes) = 0 then raise exception 'only own rows are readable'; end if;
end $$;
-- case: FAIL a player writes a mistake directly
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.mistakes (user_id, game, item_id) values ('11111111-1111-1111-1111-111111111111', 'grammar-quiz', gen_random_uuid())
-- case: FAIL someone else answers a round
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
  ('00000000-0000-0000-0000-0000000000b1', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into public.mistake_runs (id, user_id, games, items, started_at, last_at) values
  ('00000000-0000-0000-0000-00000000f009', '11111111-1111-1111-1111-111111111111', array['grammar-quiz'], array['00000000-0000-0000-0000-0000000000b1'::uuid], now() - interval '1 minute', now() - interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.answer_mistake('00000000-0000-0000-0000-00000000f009', 'an')
-- case: FAIL an answer faster than a second
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
  ('00000000-0000-0000-0000-0000000000b1', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into public.mistake_runs (id, user_id, games, items) values
  ('00000000-0000-0000-0000-00000000f009', '11111111-1111-1111-1111-111111111111', array['grammar-quiz'], array['00000000-0000-0000-0000-0000000000b1'::uuid]);
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.answer_mistake('00000000-0000-0000-0000-00000000f009', 'an')
-- case: FAIL an answer that is not an option
delete from public.grammar_questions;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.grammar_questions (id, topic, level, prompt, options, correct_index, explanation_uk, explanation_en) values
  ('00000000-0000-0000-0000-0000000000b1', 'articles', 'A1', 'I have ___ apple.', array['a','an','the','two'], 1, 'Перед голосним — an.', 'Use an before a vowel sound.');
insert into public.mistake_runs (id, user_id, games, items, started_at, last_at) values
  ('00000000-0000-0000-0000-00000000f009', '11111111-1111-1111-1111-111111111111', array['grammar-quiz'], array['00000000-0000-0000-0000-0000000000b1'::uuid], now() - interval '1 minute', now() - interval '1 minute');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.answer_mistake('00000000-0000-0000-0000-00000000f009', 'any')

-- case: a wrong Swipe Cards answer makes the word a mistake; only a right answer on its own definition puts it right
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
create temporary table picked on commit drop as
  select (array_agg(c.id order by c.id))[1] as a, (array_agg(c.id order by c.id))[2] as b from public.swipe_cards c;
-- Card a shows its own definition, card b shows a's.
insert into public.swipe_runs (id, user_id, cards, shown)
select '00000000-0000-0000-0000-00000000f101', '11111111-1111-1111-1111-111111111111', array[p.a, p.b, p.b], array[p.a, p.a, p.b] from picked p;
-- "No" to a's own definition: wrong. "Yes" to b with a's definition: wrong.
update public.swipe_runs set answers = array[false], wrong = 1 where id = '00000000-0000-0000-0000-00000000f101';
update public.swipe_runs set answers = array[false, true], wrong = 2 where id = '00000000-0000-0000-0000-00000000f101';
do $$ begin
  assert (select count(*) from public.mistakes where game = 'swipe-cards') = 2, 'both words are mistakes';
  assert (select item_id from public.mistakes where game = 'swipe-cards' order by item_id limit 1) = (select a::text from picked), 'kept by card id';
end $$;
-- A right "no" to someone else's definition leaves the mistake; a right "yes" to its own puts it right.
insert into public.swipe_runs (id, user_id, cards, shown)
select '00000000-0000-0000-0000-00000000f102', '11111111-1111-1111-1111-111111111111', array[p.a, p.b], array[p.b, p.b] from picked p;
update public.swipe_runs set answers = array[false], correct = 1 where id = '00000000-0000-0000-0000-00000000f102';
update public.swipe_runs set answers = array[false, true], correct = 2 where id = '00000000-0000-0000-0000-00000000f102';
do $$ begin
  assert (select array_agg(item_id) from public.mistakes where game = 'swipe-cards') = array[(select a::text from picked)], 'only b is put right';
end $$;

-- case: a word typed wrong in Listen & Type is a mistake, typed right (after a clue too) it is put right
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
create temporary table heard on commit drop as
  select array_agg(i.text order by i.text) as items from (select text from public.listen_items where kind = 'word' and tier = 1 order by text limit 10) as i;
insert into public.listen_runs (id, user_id, kind, tier, items)
select '00000000-0000-0000-0000-00000000f201', '11111111-1111-1111-1111-111111111111', 'word', 1, h.items from heard h;
insert into public.listen_runs (id, user_id, kind, tier, items)
select '00000000-0000-0000-0000-00000000f202', null, 'word', 1, h.items from heard h;
update public.listen_runs set marks = 'w';
update public.listen_runs set marks = 'ww';
do $$ begin
  assert (select count(*) from public.mistakes where game = 'listen-and-type') = 2, 'two mistakes, none for the visitor';
end $$;
insert into public.listen_runs (id, user_id, kind, tier, items)
select '00000000-0000-0000-0000-00000000f203', '11111111-1111-1111-1111-111111111111', 'word', 1, h.items from heard h;
update public.listen_runs set marks = 'c' where id = '00000000-0000-0000-0000-00000000f203';
do $$ begin
  assert (select array_agg(item_id) from public.mistakes where game = 'listen-and-type') = array[(select items[2] from heard)], 'the first is put right';
end $$;

-- case: a round deals Swipe Cards and Listen & Type mistakes; right after a clue puts it right with no point
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
delete from public.grammar_questions; delete from public.traps; delete from public.sentences;
create temporary table chosen on commit drop as
  select (select c.id from public.swipe_cards c order by c.id limit 1) as card,
    (select i.text from public.listen_items i where i.kind = 'word' and i.accept = '{}' order by i.text limit 1) as word;
insert into public.mistakes (user_id, game, item_id, missed_at)
select '11111111-1111-1111-1111-111111111111'::uuid, 'swipe-cards', c.card::text, now() - interval '2 hours' from chosen c
union all
select '11111111-1111-1111-1111-111111111111'::uuid, 'listen-and-type', c.word, now() - interval '1 hour' from chosen c;
create temporary table log (n serial, reply jsonb) on commit drop;
grant all on log, log_n_seq to authenticated;
grant select on chosen to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$ begin
  assert (public.my_mistakes() ->> 'swipe-cards')::int = 1 and (public.my_mistakes() ->> 'listen-and-type')::int = 1, 'counted per game';
end $$;
insert into log (reply) select public.start_mistake_run();
reset role;
update public.mistake_runs set last_at = last_at - interval '3 seconds', started_at = started_at - interval '3 seconds';
create temporary table answer on commit drop as select c.definition from public.swipe_cards c where c.id = (select card from chosen);
grant select on answer to authenticated;
set local role authenticated;
insert into log (reply) select public.answer_mistake(((select reply from log where n = 1) ->> 'run')::uuid, (select definition from answer));
reset role;
update public.mistake_runs set last_at = last_at - interval '3 seconds', started_at = started_at - interval '3 seconds';
set local role authenticated;
insert into log (reply) select public.answer_mistake(((select reply from log where n = 1) ->> 'run')::uuid,
  upper((select word from chosen)) || '!', null, true);
reset role;
do $$
declare
  item jsonb := (select reply from log where n = 1) -> 'item';
  card public.swipe_cards := (select c from public.swipe_cards c where c.id = (select card from chosen));
  second jsonb := (select reply from log where n = 2);
  last jsonb := (select reply from log where n = 3);
begin
  assert item ->> 'game' = 'swipe-cards' and item ->> 'kind' = 'choice' and item ->> 'prompt' = card.word, 'the word first';
  assert jsonb_array_length(item -> 'options') = 3 and item -> 'options' ? card.definition, 'its definition among three';
  assert (select count(distinct o) from jsonb_array_elements_text(item -> 'options') as o) = 3, 'three different ones';
  assert (second ->> 'correct')::boolean and second ->> 'mark' = 'r' and second ->> 'answer' = card.definition, 'right';
  assert second -> 'next' ->> 'kind' = 'listen' and second -> 'next' ->> 'text' = (select word from chosen)
    and not (second -> 'next' ->> 'sentence')::boolean and second -> 'next' ? 'meaning', 'the word to hear, with its clue';
  assert (last ->> 'correct')::boolean and last ->> 'mark' = 'c' and last ->> 'text' = (select word from chosen), 'right after a clue';
  assert (last ->> 'right')::int = 2 and (last ->> 'points')::int = 1 and (last ->> 'left')::int = 0, 'both put right, one point';
  assert (select count(*) from public.mistakes) = 0, 'no mistakes left';
end $$;
