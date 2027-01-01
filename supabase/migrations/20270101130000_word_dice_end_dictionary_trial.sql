-- Word Dice: the trial of 20270101120000 is over (Vadym, 2027-01-01, happy with how the dictionary check works). The
-- word list stays as the first check (it answers at once and keeps common words the dictionary lacks, such as "net");
-- a word that isn't on it is asked about online as before, and a kept answer is used again. The trial's parts go:
-- the timing log, the switch and the helpers. dice_web_verdict and submit_dice_word are their versions from before the
-- trial (20261231170000 and 20261231200000), unchanged.

create or replace function private.dice_web_verdict(p_word text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept boolean;
  got record;
  ok boolean;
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
  select w.ok into kept from private.dice_web_words w where w.word = p_word;
  if kept is not null then
    return case when kept then 'ok-cached' else 'unknown-cached' end;
  end if;
  if not private.dice_web_enabled() then
    return 'unknown-cached';
  end if;
  if (select count(*) from private.dice_web_words w where w.checked_at > now() - interval '1 minute') >= 120 then
    return 'unchecked';
  end if;
  select * into got from private.dice_web_fetch(p_word);
  if got.status = 404 then
    ok := false;
  elsif got.status = 200 then
    begin
      ok := private.dice_web_entry_ok(got.body);
    exception when others then
      return 'unchecked';
    end;
  else
    return 'unchecked';
  end if;
  insert into private.dice_web_words (word, ok) values (p_word, ok) on conflict (word) do nothing;
  return case when ok then 'ok' else 'unknown' end;
end;
$$;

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
  -- A word that isn't on the list is looked up online first, before the run is locked, so a slow answer never holds up
  -- the player's other words. now() stays the moment the word was sent, so a word sent in time counts even when the
  -- answer comes after the clock ran out.
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is not null and coalesce(cardinality(p_path), 0) between 1 and 16
    and not exists (select 1 from unnest(p_path) as t where t is null or t not between 0 and 15)
    and (select count(distinct t) from unnest(p_path) as t) = cardinality(p_path)
    and not run.ended and run.started_at > now() - make_interval(secs => public.dice_seconds() + 5) then
    select string_agg(run.tiles[t + 1], '' order by i) into spelled from unnest(p_path) with ordinality as x(t, i);
    if length(spelled) between 3 and 10 and not spelled = any(run.found)
      and not exists (select 1 from public.dice_words w where w.word = spelled) then
      -- Over the run's limit nothing new is asked, but an answer kept earlier still counts.
      verdict := case
        when run.web_checks < private.dice_web_checks_per_run() then private.dice_web_verdict(spelled)
        when exists (select 1 from private.dice_web_words w where w.word = spelled and w.ok) then 'ok-cached'
        else 'unknown-cached'
      end;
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

drop function private.dice_web_lookup(text, boolean);
drop function private.dice_web_busy();
drop function private.dice_web_trial();
drop table private.dice_web_timings;

select private.record_migration('20270101130000_word_dice_end_dictionary_trial');
