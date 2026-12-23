-- Word review (Vadym, 2026-12-23): a short daily review of the player's saved words. Each saved word sits on a step
-- (box 0-6); "Knew it" moves it a step up and it comes back later, "Not sure" keeps its step, "Didn't know" sends it
-- back to the start and it comes back tomorrow. The steps wait 1, 2, 4, 7, 15, 30 and 60 days. Days are the player's
-- local calendar days, so the app passes its time zone. The browser can't write the steps: only `review_word` does.

alter table public.saved_words
  add column box smallint not null default 0 check (box between 0 and 6),
  -- The local day the word is due again; null for a word never reviewed (due at once).
  add column due_on date,
  add column reviewed_at timestamptz,
  add column reviews int not null default 0 check (reviews >= 0),
  add column misses int not null default 0 check (misses >= 0);

create index saved_words_due on public.saved_words (user_id, due_on nulls last, saved_at);

-- Days a word on a step waits before it comes back.
create function public.review_interval(p_box int)
returns int
language sql
immutable
set search_path = ''
as $$
  select (array[1, 2, 4, 7, 15, 30, 60])[least(greatest(p_box, 0), 6) + 1];
$$;

-- Today in the player's time zone; an unknown zone is refused.
create function public.review_today(p_tz text)
returns date
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_tz is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then
    raise exception 'unknown time zone' using errcode = '22023';
  end if;
  return (now() at time zone p_tz)::date;
end;
$$;

-- The words due today (up to p_limit, 1-20): words already reviewed and due first (the most overdue first), then
-- words never reviewed (saved longest ago first). `due` is how many are due in all.
create function public.review_words(p_tz text, p_limit int default 10)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  today date := public.review_today(p_tz);
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'sign in to review words' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'due', (select count(*) from public.saved_words s where s.user_id = me and (s.due_on is null or s.due_on <= today)),
    'words', coalesce((
      select jsonb_agg(jsonb_build_object('word', q.word, 'box', q.box, 'reviews', q.reviews) order by q.n)
      from (
        select s.word, s.box, s.reviews, row_number() over (order by s.due_on nulls last, s.saved_at, s.word) as n
        from public.saved_words s
        where s.user_id = me and (s.due_on is null or s.due_on <= today)
        order by s.due_on nulls last, s.saved_at, s.word
        limit least(greatest(coalesce(p_limit, 10), 1), 20)
      ) q
    ), '[]'::jsonb)
  );
end;
$$;

-- How many saved words are due today and how many are saved, for the home page.
create function public.review_summary(p_tz text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  today date := public.review_today(p_tz);
  me uuid := auth.uid();
begin
  if me is null then
    return jsonb_build_object('due', 0, 'saved', 0);
  end if;
  return (
    select jsonb_build_object(
      'due', count(*) filter (where s.due_on is null or s.due_on <= today),
      'saved', count(*)
    )
    from public.saved_words s
    where s.user_id = me
  );
end;
$$;

-- One answer: 'again' (didn't know), 'hard' (not sure) or 'good' (knew it). A word that isn't due today is left as it
-- is, so answering twice can't move it up twice. Returns the word's step and the day it comes back.
create function public.review_word(p_word text, p_grade text, p_tz text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  today date := public.review_today(p_tz);
  row_box smallint;
  row_due date;
  next_box int;
begin
  if me is null then
    raise exception 'sign in to review words' using errcode = '42501';
  end if;
  if p_grade is null or p_grade not in ('again', 'hard', 'good') then
    raise exception 'unknown answer' using errcode = '22023';
  end if;
  select s.box, s.due_on into row_box, row_due
  from public.saved_words s
  where s.user_id = me and s.word = lower(p_word)
  for update;
  if not found then
    raise exception 'word not saved' using errcode = 'P0002';
  end if;
  if row_due is not null and row_due > today then
    return jsonb_build_object('box', row_box, 'due_on', row_due, 'changed', false);
  end if;

  next_box := case p_grade when 'again' then 0 when 'hard' then row_box else least(row_box + 1, 6) end;
  row_due := today + case p_grade when 'again' then 1 else public.review_interval(next_box) end;
  update public.saved_words s
  set box = next_box,
      due_on = row_due,
      reviewed_at = now(),
      reviews = s.reviews + 1,
      misses = s.misses + (p_grade = 'again')::int
  where s.user_id = me and s.word = lower(p_word);
  return jsonb_build_object('box', next_box, 'due_on', row_due, 'changed', true);
end;
$$;

revoke execute on function public.review_interval(int), public.review_today(text) from public, anon;
revoke execute on function public.review_words(text, int), public.review_summary(text), public.review_word(text, text, text)
  from public, anon;
grant execute on function public.review_interval(int), public.review_today(text) to authenticated;
grant execute on function public.review_words(text, int), public.review_summary(text), public.review_word(text, text, text)
  to authenticated;

select private.record_migration('20261223201500_word_review');
