-- Cases for the words migration, run by `npm run test:sql` (see scripts/test-sql.mjs). Each case loads a few words.

-- case: the answers of a big word follow the game's rule
insert into public.words (word, is_answer, is_big, translation_uk) values
  ('trouble', false, true, 'біда'), ('rot', true, false, 'гниль'), ('tub', true, false, 'ванна'),
  ('blue', true, false, 'синій'), ('root', true, false, 'корінь'), ('to', true, false, 'до'), ('table', true, false, 'стіл');
select public.rebuild_round_answers();
select string_agg(word, ',' order by word) as answers from public.round_answers where big_word = 'trouble'
-- case: a signed-out visitor gets a random round with answers and translations
insert into public.words (word, is_answer, is_big, translation_uk) values
  ('trouble', false, true, 'біда'), ('rot', true, false, 'гниль'), ('blue', true, false, 'синій');
select public.rebuild_round_answers();
set local role anon;
select public.random_round() as round
-- case: a round the browser already has comes back without its answers
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
set local role anon;
select public.random_round(array['trouble']) as round
-- case: the daily round is the same word all day
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('kitchen', false, true), ('rot', true, false);
select public.rebuild_round_answers();
set local role authenticated;
select (public.daily_round('2026-12-15') ->> 'big_word') = (public.daily_round('2026-12-15') ->> 'big_word') as same
-- case: no big words yet: no round
set local role anon;
select public.random_round() is null as empty
-- case: FAIL a visitor adds a word
set local role anon;
insert into public.words (word, is_answer) values ('zzz', true)
-- case: FAIL a player changes a translation
insert into public.words (word, is_answer, translation_uk) values ('rot', true, 'гниль');
set local role authenticated;
update public.words set translation_uk = 'x' where word = 'rot'
-- case: FAIL a visitor reads all answers at once
set local role anon;
select * from public.round_answers
-- case: FAIL a visitor rebuilds the answers
set local role anon;
select public.rebuild_round_answers()
-- case: FAIL a word with capitals
insert into public.words (word, is_answer) values ('Rot', true)
-- case: a big word keeps its definitions, and a visitor can read them
insert into public.words (word, is_answer, is_big, definitions) values ('trouble', false, true, '[{"partOfSpeech": "noun", "text": "A difficulty."}]');
set local role anon;
select definitions -> 0 ->> 'text' as text from public.words where word = 'trouble'
-- case: FAIL three definitions on one word
insert into public.words (word, is_answer, definitions) values ('zzz', true, '[{"a":1},{"a":2},{"a":3}]')
-- case: FAIL definitions that are not a list
insert into public.words (word, is_answer, definitions) values ('zzz', true, '{"a": 1}')
-- case: a round with answers and an extra word is saved
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.words (word, is_answer, is_big, is_extra) values ('trouble', false, true, false), ('rot', true, false, false), ('tub', true, false, false), ('blue', false, false, true);
select public.rebuild_round_answers();
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.word_builder_rounds (client_id, duration_minutes, min_word_length, big_word, found_words) values (gen_random_uuid(), 3, 3, 'trouble', '{rot,tub,blue}');
select words_found from public.word_builder_rounds
-- case: FAIL a round with a word that is not a word of the round
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.words (word, is_answer, is_big) values ('trouble', false, true), ('rot', true, false);
select public.rebuild_round_answers();
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.word_builder_rounds (client_id, duration_minutes, min_word_length, big_word, found_words) values (gen_random_uuid(), 3, 3, 'trouble', '{rot,toe}')
-- case: FAIL an extra word that does not fit the big word's letters
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.words (word, is_answer, is_big, is_extra) values ('trouble', false, true, false), ('zebra', false, false, true);
select public.rebuild_round_answers();
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
insert into public.word_builder_rounds (client_id, duration_minutes, min_word_length, big_word, found_words) values (gen_random_uuid(), 3, 3, 'trouble', '{zebra}')
-- case: an extra word is not an answer of any round
insert into public.words (word, is_answer, is_big, is_extra) values ('trouble', false, true, false), ('blue', false, false, true);
select public.rebuild_round_answers();
select count(*) as answers from public.round_answers
-- case: FAIL a visitor calls the round check
set local role anon;
select public.round_words_ok('trouble', '{rot}')
-- case: the extra words seed loads, and loading it twice adds nothing
\i supabase/seed/extra_words.sql
\i supabase/seed/extra_words.sql
select count(*) > 100 as loaded, count(*) = count(distinct word) as unique_words, bool_and(is_extra) as all_extra, bool_and(not is_answer and not is_big) as only_extra from public.words
-- case: the extra words seed keeps a game word a game word (it only marks it as extra too)
insert into public.words (word, is_answer, is_big) values ('abet', true, false);
\i supabase/seed/extra_words.sql
select is_answer, is_extra from public.words where word = 'abet'
-- case: the extra words seed drops a rare word it no longer lists, and keeps a game word that was extra a game word
insert into public.words (word, is_answer, is_big, is_extra) values ('lev', false, false, true), ('slept', true, false, true);
\i supabase/seed/extra_words.sql
select (select count(*) from public.words where word = 'lev') = 0 as lev_gone,
  (select is_answer and not is_extra from public.words where word = 'slept') as slept_answer

-- case: a random round skips the big words the tab played lately, then deals the one played longest ago
insert into public.words (word, is_answer, is_big) values
  ('trouble', false, true), ('kitchen', false, true), ('quarter', false, true), ('rot', true, false);
select public.rebuild_round_answers();
set local role anon;
select (public.random_round('{}', array['trouble', 'quarter']) ->> 'big_word') = 'kitchen' as unseen,
  (public.random_round('{}', array['kitchen', 'trouble', 'quarter']) ->> 'big_word') = 'kitchen' as oldest
-- case: signed in, a random round deals a big word the account never played, then the one played longest ago
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.words (word, is_answer, is_big) values
  ('trouble', false, true), ('kitchen', false, true), ('quarter', false, true), ('rot', true, false);
select public.rebuild_round_answers();
alter table public.word_builder_rounds disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, found_words, played_at) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', '{}', now() - interval '2 days'),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'quarter', '{}', now() - interval '1 day');
alter table public.word_builder_rounds enable trigger user;
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select (public.random_round() ->> 'big_word') = 'kitchen' as never_played,
  (public.random_round('{}', array['kitchen']) ->> 'big_word') = 'trouble' as played_longest_ago
-- case: a friend's link skips the sharer's big word, even when every other big word was played lately or by the account
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.words (word, is_answer, is_big) values
  ('trouble', false, true), ('kitchen', false, true), ('quarter', false, true), ('rot', true, false);
select public.rebuild_round_answers();
alter table public.word_builder_rounds disable trigger user;
insert into public.word_builder_rounds (user_id, client_id, duration_minutes, min_word_length, big_word, found_words, played_at) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), 3, 3, 'trouble', '{}', now() - interval '1 day');
alter table public.word_builder_rounds enable trigger user;
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select (public.random_round('{}', '{}', 'kitchen') ->> 'big_word') <> 'kitchen' as unplayed_skipped,
  (public.random_round('{}', array['trouble', 'quarter'], 'KITCHEN') ->> 'big_word') <> 'kitchen' as only_fresh_word_skipped,
  (public.random_round('{}', '{}', null) ->> 'big_word') = 'kitchen' as no_skip_as_before
