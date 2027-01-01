-- Word Dice trial (Vadym, 2027-01-01): every word goes to the dictionary, to see how long that takes. Nothing is deleted
-- from public.dice_words: the list stays, so a word that counts today still counts when the dictionary is slow, down or
-- doesn't know it. What the trial changes:
-- - every word (listed or not) is asked about again, with no kept answer, so the player waits the real time;
-- - the 30 lookups a round don't apply (a round has more words than that); the 120 a minute for the site still do;
-- - every lookup is written to private.dice_web_timings (the word, how long it took, the answer; never who sent it),
--   so the times can be read afterwards: see the query at the end of this file.
-- Turning it off: a migration that makes private.dice_web_trial() return false. Lookups are still timed afterwards.

create function private.dice_web_trial()
returns boolean language sql immutable as $$ select true $$;

-- One row per request to the dictionary. Kept 30 days.
create table private.dice_web_timings (
  id bigint generated always as identity primary key,
  word text not null,
  at timestamptz not null default now(),
  ms int not null,
  status int not null,
  verdict text not null check (verdict in ('ok', 'unknown', 'unchecked')),
  listed boolean not null
);
create index dice_web_timings_at on private.dice_web_timings (at);
alter table private.dice_web_timings enable row level security;
revoke all on private.dice_web_timings from public, anon, authenticated;

-- One timed request to the dictionary: 'ok', 'unknown' or 'unchecked' (slow, down, unreadable). A clear answer is kept in
-- private.dice_web_words (used again once the trial is over).
create function private.dice_web_lookup(p_word text, p_listed boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  started timestamptz := clock_timestamp();
  got record;
  ok boolean;
  verdict text;
begin
  select * into got from private.dice_web_fetch(p_word);
  if got.status = 404 then
    ok := false;
  elsif got.status = 200 then
    begin
      ok := private.dice_web_entry_ok(got.body);
    exception when others then
      ok := null;
    end;
  end if;
  verdict := case when ok then 'ok' when not ok then 'unknown' else 'unchecked' end;
  insert into private.dice_web_timings (word, ms, status, verdict, listed)
  values (p_word, round(extract(epoch from clock_timestamp() - started) * 1000)::int, coalesce(got.status, 0), verdict,
    p_listed);
  if ok is not null then
    insert into private.dice_web_words (word, ok) values (p_word, ok)
    on conflict (word) do update set ok = excluded.ok, checked_at = now();
  end if;
  delete from private.dice_web_timings t where t.at < now() - interval '30 days';
  return verdict;
end;
$$;

-- Too many lookups this minute for the whole site (120).
create function private.dice_web_busy()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$ select (select count(*) from private.dice_web_timings t where t.at > now() - interval '1 minute') >= 120 $$;

-- The verdict on a word that isn't on our list (latest version from 20261231170000, now timed through dice_web_lookup):
-- 'ok' or 'unknown' after a lookup, 'ok-cached' or 'unknown-cached' without one, 'unchecked' when the dictionary
-- couldn't be asked. During the trial a kept answer isn't used.
create or replace function private.dice_web_verdict(p_word text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept boolean;
begin
  if p_word !~ '^[a-z]{3,10}$' or exists (select 1 from private.word_denylist w where w.word = p_word) then
    return 'unknown-cached';
  end if;
  -- A plain plural or past tense of a listed word (or of one the dictionary confirmed) doesn't count (the list's rule).
  if exists (
    select 1 from (select w.word from public.dice_words w union all select k.word from private.dice_web_words k where k.ok) as known
    where (p_word like '%s' and known.word = left(p_word, -1))
      or (p_word like '%ed' and known.word in (left(p_word, -2), left(p_word, -1)))
  ) then
    return 'unknown-cached';
  end if;
  if not private.dice_web_trial() then
    select w.ok into kept from private.dice_web_words w where w.word = p_word;
    if kept is not null then
      return case when kept then 'ok-cached' else 'unknown-cached' end;
    end if;
  end if;
  if not private.dice_web_enabled() then
    return 'unknown-cached';
  end if;
  if private.dice_web_busy() then
    return 'unchecked';
  end if;
  return private.dice_web_lookup(p_word, false);
end;
$$;

revoke all on function private.dice_web_trial() from public, anon, authenticated;
revoke all on function private.dice_web_lookup(text, boolean) from public, anon, authenticated;
revoke all on function private.dice_web_busy() from public, anon, authenticated;
revoke all on function private.dice_web_verdict(text) from public, anon, authenticated;

-- Latest version from 20261231200000; only the pre-check changes: during the trial a listed word is asked about too
-- (timed, but it counts whatever the answer), and the round's 30 lookups don't apply.
create or replace function public.submit_dice_word(p_run uuid, p_path int[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.dice_runs;
  spelled text;
  points int;
  verdict text := 'unknown-cached';
begin
  -- A word is looked up online first, before the run is locked, so a slow answer never holds up the player's other
  -- words. now() stays the moment the word was sent, so a word sent in time counts even when the answer comes after the
  -- clock ran out.
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is not null and coalesce(cardinality(p_path), 0) between 1 and 16
    and not exists (select 1 from unnest(p_path) as t where t is null or t not between 0 and 15)
    and (select count(distinct t) from unnest(p_path) as t) = cardinality(p_path)
    and not run.ended and run.started_at > now() - make_interval(secs => public.dice_seconds() + 5) then
    select string_agg(run.tiles[t + 1], '' order by i) into spelled from unnest(p_path) with ordinality as x(t, i);
    if length(spelled) between 3 and 10 and not spelled = any(run.found) then
      if exists (select 1 from public.dice_words w where w.word = spelled) then
        -- Trial: a listed word is timed too; the list decides.
        if private.dice_web_trial() and private.dice_web_enabled() and not private.dice_web_busy() then
          perform private.dice_web_lookup(spelled, true);
        end if;
      else
        -- Over the run's limit nothing new is asked, but an answer kept earlier still counts (no limit in the trial).
        verdict := case
          when private.dice_web_trial() or run.web_checks < private.dice_web_checks_per_run() then private.dice_web_verdict(spelled)
          when exists (select 1 from private.dice_web_words w where w.word = spelled and w.ok) then 'ok-cached'
          else 'unknown-cached'
        end;
      end if;
    end if;
  end if;

  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid() for update;
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_path), 0) = 0 or cardinality(p_path) > 16
    or exists (select 1 from unnest(p_path) as t where t is null or t not between 0 and 15)
    or (select count(distinct t) from unnest(p_path) as t) <> cardinality(p_path) then
    return jsonb_build_object('ok', false, 'word', null, 'reason', 'path');
  end if;
  select string_agg(run.tiles[t + 1], '' order by i) into spelled from unnest(p_path) with ordinality as x(t, i);
  if run.ended or run.started_at <= now() - make_interval(secs => public.dice_seconds() + 5) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'time');
  end if;
  if length(spelled) < 3 then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'short');
  end if;
  if length(spelled) > 10 then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'long');
  end if;
  if spelled = any(run.found) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'found');
  end if;
  if not exists (select 1 from public.dice_words w where w.word = spelled) then
    -- A new lookup counts toward the run's limit (dice_web_checks_per_run); a kept answer doesn't.
    if verdict in ('ok', 'unknown', 'unchecked') then
      update public.dice_runs as d set web_checks = d.web_checks + 1 where d.id = run.id;
    end if;
    if verdict not in ('ok', 'ok-cached') then
      return jsonb_build_object('ok', false, 'word', spelled,
        'reason', case when verdict = 'unchecked' then 'unchecked' else 'unknown' end);
    end if;
  end if;
  if cardinality(run.found) >= 2 * extract(epoch from now() - run.started_at) then
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'fast');
  end if;
  points := public.dice_points(spelled);
  update public.dice_runs as d set found = d.found || spelled, score = d.score + points, last_at = now() where d.id = run.id;
  if run.duel_id is not null then
    update public.dice_duels set
      creator_score = case when creator = run.user_id then creator_score + points else creator_score end,
      creator_words = case when creator = run.user_id then creator_words + 1 else creator_words end,
      opponent_score = case when opponent = run.user_id then opponent_score + points else opponent_score end,
      opponent_words = case when opponent = run.user_id then opponent_words + 1 else opponent_words end
    where id = run.duel_id;
  end if;
  if run.class_id is not null then
    update public.class_players set score = score + points, detail = detail + 1
    where class_id = run.class_id and user_id = run.user_id;
  end if;
  return jsonb_build_object('ok', true, 'word', spelled, 'points', points, 'score', run.score + points,
    'words', cardinality(run.found) + 1);
end;
$$;

-- Reading the trial (SQL Editor):
-- select count(*) as lookups, round(avg(ms)) as avg_ms,
--   percentile_cont(0.5) within group (order by ms) as median_ms, percentile_cont(0.95) within group (order by ms) as p95_ms,
--   max(ms) as max_ms, count(*) filter (where verdict = 'unchecked') as unchecked,
--   count(*) filter (where listed and verdict = 'unknown') as listed_but_unknown
-- from private.dice_web_timings;

select private.record_migration('20270101120000_word_dice_dictionary_trial');
