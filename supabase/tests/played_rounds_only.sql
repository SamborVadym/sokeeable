-- Cases for 20261224060000_played_rounds_only and 20261230080000_rounds_with_mistakes_count, run by `npm run test:sql`:
-- a round played to the end with an answer counts as a result (badges, streak, daily goal, games played), even when
-- every answer was wrong. Rows are added as the database owner.

-- case: a round left at once, or with no answer, is no result and gives no badge; one with only wrong answers counts
insert into public.words (word, is_answer, is_big) values ('trouble', false, true);
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
alter table public.word_builder_rounds disable trigger user;
alter table public.typing_tests disable trigger user;
-- Word Builder: checked rounds at 05:30 in Kyiv (the player's clock). One ended with End game a minute in (with a word), one with no word, one
-- that ran to its end with a word: only the last counts.
insert into public.challenge_sessions (id, user_id, kind, big_word, day, started_at, ends_at, finished_at, found_words) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'daily', 'trouble', '2026-12-10',
    '2026-12-10 03:30+00', '2026-12-10 03:33+00', '2026-12-10 03:31+00', '{rot}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'daily', 'trouble', '2026-12-11',
    '2026-12-11 03:30+00', '2026-12-11 03:33+00', '2026-12-11 03:33+00', '{}'),
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'daily', 'trouble', '2026-12-12',
    '2026-12-12 03:30+00', '2026-12-12 03:33+00', '2026-12-12 03:32:59+00', '{rot,tub}');
insert into public.word_builder_rounds (user_id, client_id, played_at, duration_minutes, min_word_length, big_word, found_words, daily_date, session_id)
select '11111111-1111-1111-1111-111111111111', s.id, s.finished_at, 3, 3, 'trouble', s.found_words, s.day, s.id
from public.challenge_sessions s;
-- Typing: a test with nothing typed is no result; one with only wrong keys (0 wpm with "Stop on error") is.
insert into public.typing_tests (user_id, client_id, played_at, duration_s, variant, stop_on_error, wpm, raw_wpm, accuracy, mistakes) values
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-10 03:40+00', 30, 'paragraphs', true, 0, 0, 100, 0),
  ('11111111-1111-1111-1111-111111111111', gen_random_uuid(), '2026-12-10 12:00+00', 30, 'paragraphs', true, 0, 0, 0, 12);
-- Traps: ten answers, none right (a result).
insert into public.traps_runs (user_id, last_at, served, answered, correct, streak, best)
select '11111111-1111-1111-1111-111111111111', '2026-12-10 03:40+00', array_agg(gen_random_uuid()), 10, 0, 0, 0 from generate_series(1, 10);
-- Word Dice: a round left with End game (with a word), and one that ran out with no word.
insert into public.dice_runs (user_id, tiles, found, score, started_at, ended) values
  ('11111111-1111-1111-1111-111111111111', public.dice_roll(), array['cat'], 1, now() - interval '1 hour', true),
  ('11111111-1111-1111-1111-111111111111', public.dice_roll(), '{}', 0, now() - interval '1 hour', false);
-- Picture Match: ten pictures, none right on the first tap (a result).
insert into public.picture_runs (user_id, served, options, answered, correct, started_at, finished_at, paced)
select '11111111-1111-1111-1111-111111111111', array_agg(word), jsonb_agg(jsonb_build_array(word)), 10, 0,
  '2026-12-10 11:55+00', '2026-12-10 12:00+00', true
from (select word from public.picture_words limit 10) w;
-- Guess the Word: given up after a guess (no result), and six wrong tries (a result).
insert into public.guess_runs (user_id, word, guesses, started_at, finished_at, ended) values
  ('11111111-1111-1111-1111-111111111111', 'apple', array['bread'], now(), now(), true),
  ('11111111-1111-1111-1111-111111111111', 'apple', array['bread', 'chair', 'house', 'ocean', 'water', 'money'],
    '2026-12-10 11:55+00', '2026-12-10 12:00+00', false);
-- Listen & Type: all ten wrong (a result).
insert into public.listen_runs (user_id, kind, tier, items, marks, started_at, finished_at) values
  ('11111111-1111-1111-1111-111111111111', 'word', 1, (select array_agg(text) from (select text from public.listen_items limit 10) t), 'wwwwwwwwww',
    '2026-12-10 11:55+00', '2026-12-10 12:00+00');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  a jsonb := public.my_achievements('Europe/Kyiv');
  totals jsonb := public.my_totals();
begin
  -- Word Builder, the typing test with mistakes, Traps, Picture Match, the lost Guess the Word word and Listen & Type.
  if (a ->> 'results')::int <> 6 or (a ->> 'games')::int <> 6 or (a ->> 'early')::int <> 2 or (a ->> 'daily')::int <> 1
    or (a ->> 'typing_tests')::int <> 1 or (a ->> 'traps_runs')::int <> 1 or (a ->> 'dice_rounds')::int <> 0
    or (a ->> 'picture_rounds')::int <> 1 or (a ->> 'listen_rounds')::int <> 1 or (a ->> 'guess_solved')::int <> 0 then
    raise exception 'wrong counts: %', a;
  end if;
  if totals -> 'games' ->> 'word-builder' <> '1' or totals -> 'games' ->> 'guess-the-word' <> '1'
    or totals -> 'games' ? 'word-dice' or (totals ->> 'rounds')::int <> 1 or (totals ->> 'tests')::int <> 1 then
    raise exception 'wrong totals: %', totals;
  end if;
end $$;
select 'ok' as only_played
