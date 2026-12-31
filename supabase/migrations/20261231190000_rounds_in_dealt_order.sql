-- Rounds were dealt in the bank's own order (Listen & Type, Phrasal Verbs, Irregular Verbs, Tense Detective, Verb
-- Shuffle): the right items were picked, but `row_number() over ()` numbers rows before the query's ORDER BY sorts
-- them, so every round showed them as they sit in the bank (Tense Detective's lessons alternate the two tenses there,
-- and its mixed round came lesson by lesson). Each function is redefined from its latest version with only that change:
-- the number follows the dealing order (unseen first, then seen longest ago, random within that). Run once.

create or replace function public.start_listen_run(p_kind text, p_level text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  wanted text := case when p_kind = 'sentence' then 'sentence' else 'word' end;
  level_tier smallint := public.listen_tier(p_level);
  dealt text[];
  run public.listen_runs;
begin
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.listen_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.listen_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.text order by picked.n) into dealt
  from (
    select i.text, row_number() over (
      order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], i.text) nulls first, seen.at nulls first, random()
    ) as n
    from public.listen_items i
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select l.items, l.started_at from public.listen_runs l where me is not null and l.user_id = me
              order by l.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = i.text
    where i.kind = wanted and i.tier = level_tier
    order by n
    limit 10
  ) as picked;
  insert into public.listen_runs (user_id, kind, tier, items) values (me, wanted, level_tier, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'kind', run.kind, 'total', 10, 'item', public.listen_item_view(run.items[1], 1));
end;
$$;

create or replace function public.start_phrasal_run(p_level text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  level_tier smallint := public.phrasal_tier(p_level);
  dealt text[];
  run public.phrasal_runs;
begin
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.phrasal_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.phrasal_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.sentence order by picked.n) into dealt
  from (
    select i.sentence, row_number() over (
      order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], i.sentence) nulls first, seen.at nulls first, random()
    ) as n
    from public.phrasal_items i
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select p.items, p.started_at from public.phrasal_runs p where me is not null and p.user_id = me
              order by p.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = i.sentence
    where i.tier = level_tier
    order by n
    limit 10
  ) as picked;
  insert into public.phrasal_runs (user_id, tier, items) values (me, level_tier, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'total', 10, 'item', public.phrasal_item_view(run.items[1], 1));
end;
$$;

create or replace function public.start_irregular_run(p_level text, p_lang text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.irregular_player();
  level_tier smallint := public.irregular_tier(p_level);
  dealt text[];
  run public.irregular_runs;
begin
  if p_lang is null or p_lang not in ('uk', 'es') then
    raise exception 'unknown language' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.irregular_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.irregular_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.base order by picked.n) into dealt
  from (
    select v.base, row_number() over (
      order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], v.base) nulls first, seen.at nulls first, random()
    ) as n
    from public.irregular_verbs v
    left join (
      select x.verb, max(x.started_at) as at
      from (
        select unnest(r.verbs) as verb, r.started_at
        from (select i.verbs, i.started_at from public.irregular_runs i where me is not null and i.user_id = me
              order by i.started_at desc limit 200) as r
      ) as x
      group by x.verb
    ) as seen on seen.verb = v.base
    where v.tier <= level_tier
    order by n
    limit 10
  ) as picked;
  insert into public.irregular_runs (user_id, tier, lang, verbs) values (me, level_tier, p_lang, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'total', 10, 'item', public.irregular_item_view(run.verbs[1], 1, run.lang));
end;
$$;

create or replace function public.start_tense_run(p_lesson int, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  dealt text[];
  run public.tense_runs;
begin
  if p_lesson is null or p_lesson not between 0 and 6 then
    raise exception 'no such lesson' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.tense_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.tense_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.sentence order by picked.n) into dealt
  from (
    select i.sentence, row_number() over (
      order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], i.sentence) nulls first, seen.at nulls first, random()
    ) as n
    from public.tense_items i
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select t.items, t.started_at from public.tense_runs t where me is not null and t.user_id = me
              order by t.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = i.sentence
    where p_lesson = 0 or i.lesson = p_lesson
    order by n
    limit 10
  ) as picked;
  if dealt is null then
    raise exception 'no situations' using errcode = '22023';
  end if;
  insert into public.tense_runs (user_id, lesson, items) values (me, p_lesson, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'lesson', run.lesson, 'total', cardinality(run.items),
    'item', public.tense_item_view(run.items[1], 1, run.lesson <> 0));
end;
$$;

create or replace function public.start_verb_run(p_mode text, p_recent text[] default '{}')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.listen_player();
  dealt text[];
  run public.verb_runs;
begin
  if p_mode is null or p_mode not in ('easy', 'hard') then
    raise exception 'no such mode' using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.verb_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.verb_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  select array_agg(picked.id order by picked.n) into dealt
  from (
    select v.id, row_number() over (
      order by array_position((coalesce(p_recent, '{}'::text[]))[1:500], v.id) nulls first, seen.at nulls first, random()
    ) as n
    from public.verb_puzzles v
    left join (
      select x.item, max(x.started_at) as at
      from (
        select unnest(r.items) as item, r.started_at
        from (select t.items, t.started_at from public.verb_runs t where me is not null and t.user_id = me
              order by t.started_at desc limit 200) as r
      ) as x
      group by x.item
    ) as seen on seen.item = v.id
    where v.mode = p_mode
    order by n
    limit 5
  ) as picked;
  if dealt is null then
    raise exception 'no puzzles' using errcode = '22023';
  end if;
  insert into public.verb_runs (user_id, mode, items) values (me, p_mode, dealt) returning * into run;
  return jsonb_build_object('run', run.id, 'mode', run.mode, 'total', cardinality(run.items),
    'puzzle', public.verb_puzzle_view(run.items[1], 1));
end;
$$;

select private.record_migration('20261231190000_rounds_in_dealt_order');
