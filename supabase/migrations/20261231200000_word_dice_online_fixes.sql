-- Word Dice's online check, three fixes (each function is its latest version with only that change). Run once.
-- 1. Signed-out players (the `anon` role) have a 3 s statement timeout, shorter than the 4 s the dictionary was given:
--    a slow answer cancelled the whole word with an error instead of "couldn't check". It gets 2.5 s now.
-- 2. A definition starting "A state of ..." (or "A country dance") was taken for a place name, so words whose only
--    meaning reads like that were refused. Only "a state/city/... in/of/on" places are refused now. Refusals kept so far
--    are forgotten, so those words are asked again.
-- 3. After a round's 30 lookups, a word the dictionary had already confirmed was refused too.

create or replace function private.dice_web_fetch(p_word text)
returns table (status int, body text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_extension where extname = 'http') then
    return query select 0, null::text;
    return;
  end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT_MS', '2500');
  perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '1500');
  return query execute
    'select r.status, r.content::text from extensions.http_get(''https://api.dictionaryapi.dev/api/v2/entries/en/'' || $1) as r'
    using p_word;
exception when others then
  return query select 0, null::text;
end;
$$;

create or replace function private.dice_web_entry_ok(p_body text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(bool_or(true), false)
  from jsonb_array_elements(case when jsonb_typeof(p_body::jsonb) = 'array' then p_body::jsonb else '[]'::jsonb end) as e,
    jsonb_array_elements(coalesce(e -> 'meanings', '[]')) as m,
    jsonb_array_elements(coalesce(m -> 'definitions', '[]')) as d
  where lower(m ->> 'partOfSpeech') in ('noun', 'verb', 'adjective', 'adverb', 'interjection', 'pronoun',
      'preposition', 'conjunction', 'determiner', 'numeral', 'exclamation')
    and coalesce(d ->> 'definition', '') <> ''
    and (d ->> 'definition') !~* '^\W*(an? |the )?((male |female )?(given name|surname|first name)|abbreviation|initialism|acronym|(alternative|obsolete|archaic|dated|nonstandard|eye dialect|misspelling)( form| spelling)?( of)?|(simple )?past (tense|participle)|present participle|plural( form)? of|third-person singular|comparative form|superlative form|a placename|a (city|town|river|country)( (in|of|on) |,)|a state( in |,)|a state of (the )?(united states|india|australia|mexico|brazil|nigeria|germany))'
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

delete from private.dice_web_words where not ok;

select private.record_migration('20261231200000_word_dice_online_fixes');
