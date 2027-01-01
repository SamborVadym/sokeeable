-- Cases for Word Dice's online check of words that aren't on the list (20261231170000_word_dice_online_check.sql).
-- The dictionary is replaced by a stand-in: the tests never go online. Board (row by row): c a t s / qu i e a / r n o d / l p m b.

-- case: a word missing from the list is asked about once; names and plain plurals are refused without asking
create table public.web_asked (word text);
grant insert, select on public.web_asked to anon;
create or replace function private.dice_web_enabled() returns boolean language sql as $$ select true $$;
create or replace function private.dice_web_fetch(p_word text)
returns table (status int, body text) language plpgsql security definer set search_path = '' as $$
begin
  insert into public.web_asked values (p_word);
  if p_word = 'cat' then
    return query select 200, '[{"word":"cat","meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A small domesticated animal."}]}]}]';
  elsif p_word = 'tea' then
    return query select 200, '[{"word":"TEA","meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"Abbreviation of total enterprise architecture."}]}]}]';
  elsif p_word = 'sat' then
    return query select 0, null::text;
  else
    return query select 404, '{"title":"No Definitions Found"}';
  end if;
end $$;
delete from public.dice_words where word in ('cat', 'tea', 'sat', 'cate', 'carl');
set local role anon;
create temp table got on commit drop as select public.start_dice_run() as reply;
grant select on got to anon;
reset role;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '60 seconds';
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
  reply jsonb;
begin
  -- The dictionary knows "cat": it counts like a word on the list.
  reply := public.submit_dice_word(run, array[0, 1, 2]);
  if reply <> '{"ok": true, "word": "cat", "words": 1, "score": 1, "points": 1}' then raise exception 'cat: %', reply; end if;
  -- Only an abbreviation: not a word people use.
  if public.submit_dice_word(run, array[2, 6, 7]) ->> 'reason' <> 'unknown' then raise exception 'tea'; end if;
  -- The dictionary couldn't be reached: the player is told it couldn't be checked.
  if public.submit_dice_word(run, array[3, 1, 2]) ->> 'reason' <> 'unchecked' then raise exception 'sat'; end if;
  -- Not in the dictionary.
  if public.submit_dice_word(run, array[0, 1, 2, 6]) ->> 'reason' <> 'unknown' then raise exception 'cate'; end if;
  -- A name (on the deny list): refused without asking.
  if public.submit_dice_word(run, array[0, 1, 8, 12]) ->> 'reason' <> 'unknown' then raise exception 'carl'; end if;
  -- "cats" is "cat" plus s, a plain plural: refused without asking.
  if public.submit_dice_word(run, array[0, 1, 2, 3]) ->> 'reason' <> 'unknown' then raise exception 'cats'; end if;
end $$;
reset role;
do $$
begin
  if (select array_agg(word order by word) from public.web_asked) <> array['cat', 'cate', 'sat', 'tea'] then
    raise exception 'asked: %', (select array_agg(word) from public.web_asked);
  end if;
  -- An answer that couldn't be read ("sat") isn't kept, so it is asked again next time.
  if (select array_agg(word || ':' || ok order by word) from private.dice_web_words) <> array['cat:true', 'cate:false', 'tea:false'] then
    raise exception 'kept: %', (select array_agg(word) from private.dice_web_words);
  end if;
  if (select web_checks from public.dice_runs) <> 4 or (select score from public.dice_runs) <> 1 then raise exception 'counts'; end if;
end $$;
select true as ok

-- case: a kept answer is used without asking again, and a round asks the dictionary at most 30 times
create or replace function private.dice_web_trial() returns boolean language sql as $$ select false $$;
create or replace function private.dice_web_enabled() returns boolean language sql as $$ select true $$;
create or replace function private.dice_web_fetch(p_word text)
returns table (status int, body text) language sql as $$ select 500, null::text $$;
delete from public.dice_words where word in ('cat', 'tea');
insert into private.dice_web_words (word, ok) values ('cat', true);
set local role anon;
create temp table got on commit drop as select public.start_dice_run() as reply;
grant select on got to anon;
reset role;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '60 seconds';
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
begin
  if public.submit_dice_word(run, array[0, 1, 2]) ->> 'ok' <> 'true' then raise exception 'kept cat'; end if;
  if public.submit_dice_word(run, array[2, 6, 7]) ->> 'reason' <> 'unchecked' then raise exception 'tea while down'; end if;
end $$;
reset role;
update public.dice_runs set web_checks = 30;
insert into private.dice_web_words (word, ok) values ('sat', true);
set local role anon;
do $$
begin
  if public.submit_dice_word(((select reply from got) ->> 'run')::uuid, array[3, 1, 2]) ->> 'ok' <> 'true' then
    raise exception 'a kept word over the limit';
  end if;
  if public.submit_dice_word(((select reply from got) ->> 'run')::uuid, array[2, 6, 7]) ->> 'reason' <> 'unknown' then
    raise exception 'over the limit';
  end if;
end $$;
reset role;
do $$ begin if (select web_checks from public.dice_runs) <> 30 then raise exception 'asked over the limit'; end if; end $$;
select true as ok

-- case: the dictionary's entries: a real meaning counts; names, abbreviations, plurals and old spellings don't
select private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A flatulent emission."}]}]}]')
  and private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"proper noun","definitions":[{"definition":"A city."}]}]},{"meanings":[{"partOfSpeech":"verb","definitions":[{"definition":"To run fast."}]}]}]')
  and not private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"Plural of ox."}]}]}]')
  and not private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A male given name."}]}]}]')
  and not private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"Obsolete spelling of show."}]}]}]')
  and not private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"proper noun","definitions":[{"definition":"A river in England."}]}]}]')
  and private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A state of nervous excitement."}]}]}]')
  and private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A country dance."}]}]}]')
  and not private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A state in India."}]}]}]')
  and not private.dice_web_entry_ok('[{"meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A city, the capital of a province."}]}]}]')
  and not private.dice_web_entry_ok('{"title":"No Definitions Found"}') as ok

-- case: FAIL players can't read the kept answers
set local role authenticated;
select * from private.dice_web_words

-- case: abbreviations and chat shorthand the dictionary knows are refused without asking
create or replace function private.dice_web_enabled() returns boolean language sql as $$ select true $$;
do $$
begin
  if exists (select 1 from unnest(array['nato', 'lol', 'omg', 'asap', 'ufo']) as w
    where private.dice_web_verdict(w) <> 'unknown-cached') then
    raise exception 'an abbreviation got through';
  end if;
end $$;
select true as ok

-- case: the trial (20270101120000): every word is asked and timed, the list still decides, kept answers and the round's limit don't apply
create table public.web_asked (word text);
grant insert, select on public.web_asked to anon;
create or replace function private.dice_web_trial() returns boolean language sql as $$ select true $$;
create or replace function private.dice_web_enabled() returns boolean language sql as $$ select true $$;
create or replace function private.dice_web_fetch(p_word text)
returns table (status int, body text) language plpgsql security definer set search_path = '' as $$
begin
  insert into public.web_asked values (p_word);
  if p_word = 'tea' then
    return query select 200, '[{"word":"tea","meanings":[{"partOfSpeech":"noun","definitions":[{"definition":"A drink."}]}]}]';
  else
    return query select 404, '{"title":"No Definitions Found"}';
  end if;
end $$;
delete from public.dice_words where word in ('tea', 'cate', 'sat');
insert into public.dice_words (word) values ('cat') on conflict do nothing;
insert into private.dice_web_words (word, ok) values ('tea', false);
set local role anon;
create temp table got on commit drop as select public.start_dice_run() as reply;
grant select on got to anon;
reset role;
update public.dice_runs set tiles = array['c','a','t','s','qu','i','e','a','r','n','o','d','l','p','m','b'],
  started_at = now() - interval '60 seconds', web_checks = 30;
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
begin
  -- On the list: the dictionary doesn't know it here, but it counts.
  if public.submit_dice_word(run, array[0, 1, 2]) ->> 'ok' <> 'true' then raise exception 'listed cat'; end if;
  -- Kept as "not a word", over the round's 30 lookups: asked again, and now it counts.
  if public.submit_dice_word(run, array[2, 6, 7]) ->> 'ok' <> 'true' then raise exception 'tea asked again'; end if;
  if public.submit_dice_word(run, array[0, 1, 2, 6]) ->> 'reason' <> 'unknown' then raise exception 'cate'; end if;
end $$;
reset role;
do $$
begin
  if (select array_agg(word order by word) from public.web_asked) <> array['cat', 'cate', 'tea'] then
    raise exception 'asked: %', (select array_agg(word) from public.web_asked);
  end if;
  if (select array_agg(word || ':' || verdict || ':' || listed order by word) from private.dice_web_timings)
    <> array['cat:unknown:true', 'cate:unknown:false', 'tea:ok:false'] then
    raise exception 'timings: %', (select array_agg(word || ':' || verdict) from private.dice_web_timings);
  end if;
  if exists (select 1 from private.dice_web_timings where ms < 0) then raise exception 'ms'; end if;
  if not (select ok from private.dice_web_words where word = 'tea') then raise exception 'tea kept'; end if;
end $$;
-- 120 lookups in the last minute: a listed word still counts without asking, another one couldn't be checked.
insert into private.dice_web_timings (word, ms, status, verdict, listed)
select 'x', 1, 200, 'ok', true from generate_series(1, 120);
delete from public.web_asked;
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
begin
  if public.submit_dice_word(run, array[3, 1, 2]) ->> 'reason' is distinct from 'unchecked' then raise exception 'sat busy'; end if;
end $$;
reset role;
delete from public.web_asked;
insert into public.dice_words (word) values ('sat') on conflict do nothing;
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
begin
  if public.submit_dice_word(run, array[3, 1, 2]) ->> 'ok' <> 'true' then raise exception 'listed sat busy'; end if;
end $$;
reset role;
do $$ begin if exists (select 1 from public.web_asked) then raise exception 'asked while busy'; end if; end $$;
select true as ok

-- case: FAIL players can't read the trial's times
set local role authenticated;
select * from private.dice_web_timings
