-- Cases for Guess the Word's online check of tries that aren't on the lists (20270102160000_guess_the_word_online_check.sql).
-- The dictionary is replaced by a stand-in: the tests never go online.

-- case: a try missing from the lists is looked up once; a known word is a try, one that can't be checked costs no try
create table public.web_asked (word text);
grant insert, select on public.web_asked to anon;
create or replace function private.dice_web_enabled() returns boolean language sql as $$ select true $$;
create or replace function private.dice_web_fetch(p_word text)
returns table (status int, body text) language plpgsql security definer set search_path = '' as $$
begin
  insert into public.web_asked values (p_word);
  if p_word = 'zzaxq' then
    return query select 200, '[{"word":"zzaxq","meanings":[{"partOfSpeech":"adjective","definitions":[{"definition":"Made up for this test."}]}]}]';
  elsif p_word = 'zzaxw' then
    return query select 0, null::text;
  else
    return query select 404, '{"title":"No Definitions Found"}';
  end if;
end $$;
set local role anon;
create temp table got on commit drop as select public.start_guess_run(false, array[]::text[]) as reply;
grant select on got to anon;
reset role;
update public.guess_runs set started_at = now() - interval '1 minute', word = 'apple';
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
  reply jsonb;
begin
  -- The dictionary knows it: it is a try like any word on the list.
  reply := public.guess_word(run, 'zzaxq');
  if (reply ->> 'ok')::boolean is not true or (reply ->> 'tries')::int <> 1 then raise exception 'known: %', reply; end if;
  -- Tried already: no second lookup.
  if public.guess_word(run, 'zzaxq') ->> 'reason' <> 'repeat' then raise exception 'repeat'; end if;
  -- The dictionary couldn't be reached: the player is told, and no try is used.
  if public.guess_word(run, 'zzaxw') ->> 'reason' <> 'unchecked' then raise exception 'unchecked'; end if;
  -- Not in the dictionary.
  if public.guess_word(run, 'zzaxe') ->> 'reason' <> 'unknown' then raise exception 'unknown'; end if;
  -- On the deny list: refused without asking.
  if public.guess_word(run, 'devel') ->> 'reason' <> 'unknown' then raise exception 'denied'; end if;
  -- On our list: never asked.
  if (public.guess_word(run, 'irish') ->> 'ok')::boolean is not true then raise exception 'irish'; end if;
end $$;
reset role;
do $$
begin
  if (select array_agg(word order by word) from public.web_asked) <> array['zzaxe', 'zzaxq', 'zzaxw'] then
    raise exception 'asked: %', (select array_agg(word) from public.web_asked);
  end if;
  if (select web_checks from public.guess_runs) <> 3 or (select cardinality(guesses) from public.guess_runs) <> 2 then
    raise exception 'counts';
  end if;
end $$;
select true as ok

-- case: after a round's 10 lookups nothing new is asked, but a word the dictionary confirmed earlier still counts
create or replace function private.dice_web_enabled() returns boolean language sql as $$ select true $$;
create or replace function private.dice_web_fetch(p_word text)
returns table (status int, body text) language sql as $$ select 404, '{}'::text $$;
insert into private.dice_web_words (word, ok) values ('zzaxq', true);
set local role anon;
create temp table got on commit drop as select public.start_guess_run(false, array[]::text[]) as reply;
grant select on got to anon;
reset role;
update public.guess_runs set started_at = now() - interval '1 minute', word = 'apple', web_checks = 10;
set local role anon;
do $$
declare
  run uuid := ((select reply from got) ->> 'run')::uuid;
begin
  if public.guess_word(run, 'zzaxv') ->> 'reason' <> 'unknown' then raise exception 'over the limit'; end if;
  if (public.guess_word(run, 'zzaxq') ->> 'ok')::boolean is not true then raise exception 'kept'; end if;
end $$;
reset role;
do $$
begin
  if exists (select 1 from private.dice_web_words where word = 'zzaxv') or (select web_checks from public.guess_runs) <> 10 then
    raise exception 'asked over the limit';
  end if;
end $$;
select true as ok
