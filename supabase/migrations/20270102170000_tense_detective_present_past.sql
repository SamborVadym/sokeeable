-- Tense Detective gets a seventh lesson, Present Simple or Past Simple (a player asked for it, 2027-01-02): now or
-- usually, or finished in the past. Lesson ids never change (runs, My Mistakes and the browser keep them), so it is
-- lesson 7 here; the start screen shows it first. This migration lets lesson 7 in (its tenses, the checks and
-- start_tense_run, redefined from 20261231190000_rounds_in_dealt_order with only the lesson range changed); its 30
-- situations come with the next one, 20270102170100_tense_detective_items_02. Run once in the SQL Editor, before it.

create or replace function public.tense_lesson_tenses(p_lesson int)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select case p_lesson
    when 1 then array['present-simple', 'present-continuous']
    when 2 then array['past-simple', 'past-continuous']
    when 3 then array['past-simple', 'present-perfect']
    when 4 then array['present-perfect', 'present-perfect-continuous']
    when 5 then array['will', 'going-to', 'present-continuous']
    when 6 then array['past-perfect', 'past-simple']
    when 7 then array['present-simple', 'past-simple']
    else '{}'::text[]
  end;
$$;

alter table public.tense_items drop constraint tense_items_lesson_check;
alter table public.tense_items add constraint tense_items_lesson_check check (lesson between 1 and 7);
alter table public.tense_runs drop constraint tense_runs_lesson_check;
alter table public.tense_runs add constraint tense_runs_lesson_check check (lesson between 0 and 7);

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
  if p_lesson is null or p_lesson not between 0 and 7 then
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

select private.record_migration('20270102170000_tense_detective_present_past');
