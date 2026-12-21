-- Fewer repeats: English Traps, Picture Match, Swipe Cards and Memory Match picked their traps, pictures, cards and
-- words at random each round, so a signed-in player saw the same ones again soon. Now each deals what the player
-- hasn't seen yet first, then what they saw longest ago, from their own latest 200 runs (as Grammar Quiz and Sentence
-- Builder already did). Signed out, the picks stay random. Only the ordering changes in each function.

create or replace function public.next_traps(p_run uuid, p_count int default 10)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.traps_runs := public.traps_run_for(p_run);
  picked uuid[];
begin
  -- A run is at most 50 traps (five sets); the game then starts a new run with a new streak.
  if cardinality(run.served) >= 50 then
    raise exception 'run over' using errcode = '22023';
  end if;
  if run.answered < cardinality(run.served) then
    raise exception 'answer the traps first' using errcode = '22023';
  end if;
  select array_agg(t.id) into picked
  from (
    select t.id from public.traps t
    left join (
      -- When the player last saw each trap, from their latest runs (signed in only).
      select s.id, max(r.last_at) as at
      from (select x.served, x.last_at from public.traps_runs x where x.user_id = run.user_id order by x.started_at desc limit 200) as r
      cross join unnest(r.served) as s(id)
      group by s.id
    ) as seen on seen.id = t.id
    where t.active
    order by t.id = any(run.served), seen.at nulls first, random()
    limit least(greatest(coalesce(p_count, 10), 1), 20)
  ) as t;
  update public.traps_runs set served = served || coalesce(picked, '{}'), last_at = now() where id = run.id;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', t.id, 'topic', t.topic, 'level', t.level, 'prompt', t.prompt, 'options', t.options) order by p.n)
    from unnest(picked) with ordinality as p(id, n)
    join public.traps t on t.id = p.id
  ), '[]'::jsonb);
end;
$$;


create or replace function public.start_picture_run(p_category text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  picked text[];
  opts jsonb;
  run_id uuid;
begin
  if p_category is not null and p_category not in ('animals', 'food', 'things', 'nature', 'transport', 'clothes') then
    raise exception 'Unknown group: %', p_category using errcode = '22023';
  end if;
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.picture_runs where user_id is null and last_at < now() - interval '2 hours';
  else
    if (select count(*) from public.picture_runs where user_id = me and started_at > now() - interval '1 day') >= 200 then
      raise exception 'too many rounds today' using errcode = '54000';
    end if;
    update public.picture_runs set ended_at = now() where user_id = me and ended_at is null and finished_at is null;
  end if;

  select array_agg(w.word order by w.n) into picked
  from (
    select p.word, row_number() over (order by seen.at nulls first, random()) as n
    from public.picture_words p
    left join (
      -- When the player last saw each picture, from their latest rounds (signed in only).
      select s.word, max(r.started_at) as at
      from (select x.served, x.started_at from public.picture_runs x where x.user_id = me order by x.started_at desc limit 200) as r
      cross join unnest(r.served) as s(word)
      group by s.word
    ) as seen on seen.word = p.word
    where p.active and (p_category is null or p.category = p_category)
    order by n
    limit 10
  ) as w;
  if coalesce(cardinality(picked), 0) < 10 then
    raise exception 'not enough pictures' using errcode = '22023';
  end if;

  select jsonb_agg(
    (select jsonb_agg(o.word order by random())
     from (
       select a.word
       union all
       (select d.word from public.picture_words d
        where d.active and d.category = a.category and d.word <> a.word
        order by random() limit 2)
     ) as o)
    order by p.n)
  into opts
  from unnest(picked) with ordinality as p(word, n)
  join public.picture_words a on a.word = p.word;

  insert into public.picture_runs (user_id, category, served, options)
  values (me, p_category, picked, opts)
  returning id into run_id;

  return jsonb_build_object('run', run_id, 'pictures', (
    select jsonb_agg(jsonb_build_object('id', p.n, 'emoji', w.emoji, 'options', opts -> (p.n::int - 1)) order by p.n)
    from unnest(picked) with ordinality as p(word, n)
    join public.picture_words w on w.word = p.word
  ));
end;
$$;


create or replace function public.swipe_deal(out cards int[], out shown int[])
returns record
language sql
volatile
set search_path = ''
as $$
  select array_agg(d.id order by d.ord), array_agg(d.shown order by d.ord)
  from (
    select p.id, p.ord,
      case when random() < 0.5 then p.id else coalesce((
        select o.id from public.swipe_cards o where o.pos = p.pos and o.topic <> p.topic order by random() limit 1
      ), p.id) end as shown
    from (
      select c.id, c.pos, c.topic, c.level + random() * 1.5 as ord
      from public.swipe_cards c
      left join (
        -- When the player last answered each card, from their latest runs (signed in only; a duel deals by the caller).
        select s.id, max(r.started_at) as at
        from (
          select x.cards[1:cardinality(x.answers)] as cards, x.started_at
          from public.swipe_runs x where x.user_id = auth.uid() order by x.started_at desc limit 200
        ) as r
        cross join unnest(r.cards) as s(id)
        group by s.id
      ) as seen on seen.id = c.id
      order by seen.at nulls first, random()
      limit public.swipe_deck_size()
    ) as p
  ) as d;
$$;


create or replace function public.memory_new_board(p_level text, out words text[], out faces text[], out layout smallint[])
language plpgsql
volatile
set search_path = ''
as $$
declare
  shortest int := case p_level when 'easy' then 3 when 'medium' then 4 when 'hard' then 6 end;
  longest int := case p_level when 'easy' then 5 when 'medium' then 7 when 'hard' then 10 end;
begin
  if shortest is null then
    raise exception 'Unknown level: %', p_level using errcode = '22023';
  end if;
  select array_agg(t.word order by t.pick), array_agg(t.face order by t.pick) into words, faces
  from (
    select x.word, x.face, random() as pick
    from (
      select distinct on (public.memory_face(w.translation_uk)) w.word, public.memory_face(w.translation_uk) as face, seen.at
      from public.words w
      left join (
        -- When the player last had each word on a board, from their latest boards (signed in only; a duel deals by the
        -- caller).
        select s.word, max(r.started_at) as at
        from (select x.words, x.started_at from public.memory_runs x where x.user_id = auth.uid() order by x.started_at desc limit 200) as r
        cross join unnest(r.words) as s(word)
        group by s.word
      ) as seen on seen.word = w.word
      where w.is_answer and length(w.word) between shortest and longest and public.memory_face(w.translation_uk) is not null
      order by public.memory_face(w.translation_uk), seen.at nulls first, random()
    ) as x
    order by x.at nulls first, random()
    limit 8
  ) as t;
  if coalesce(cardinality(words), 0) < 8 then
    raise exception 'no words yet' using errcode = 'P0002';
  end if;
  layout := array(select g::smallint from generate_series(0, 15) as g order by random());
end;
$$;


select private.record_migration('20261221130000_fresh_cards');
