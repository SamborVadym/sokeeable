-- Cases for the word review migration, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: the steps wait longer each time, and a step out of range is clamped
do $$
begin
  if public.review_interval(0) <> 1 or public.review_interval(1) <> 2 or public.review_interval(3) <> 7
    or public.review_interval(6) <> 60 or public.review_interval(9) <> 60 or public.review_interval(-1) <> 1 then
    raise exception 'intervals';
  end if;
end $$;

-- case: new words are due at once; "knew it" moves a word up, "not sure" keeps its step, "didn't know" starts over
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
set local role authenticated;
insert into public.saved_words (word) values ('apple'), ('bread'), ('cheese');
do $$
declare
  today date := (now() at time zone 'Europe/Kyiv')::date;
  r jsonb := public.review_words('Europe/Kyiv');
  reply jsonb;
begin
  if (r ->> 'due')::int <> 3 or jsonb_array_length(r -> 'words') <> 3 then
    raise exception 'new words: %', r;
  end if;
  reply := public.review_word('apple', 'good', 'Europe/Kyiv');
  if (reply ->> 'box')::int <> 1 or (reply ->> 'due_on')::date <> today + 2 or reply ->> 'changed' <> 'true' then
    raise exception 'good: %', reply;
  end if;
  reply := public.review_word('bread', 'hard', 'Europe/Kyiv');
  if (reply ->> 'box')::int <> 0 or (reply ->> 'due_on')::date <> today + 1 then
    raise exception 'hard: %', reply;
  end if;
  reply := public.review_word('cheese', 'again', 'Europe/Kyiv');
  if (reply ->> 'box')::int <> 0 or (reply ->> 'due_on')::date <> today + 1 then
    raise exception 'again: %', reply;
  end if;
  -- Answering again the same day changes nothing.
  reply := public.review_word('apple', 'good', 'Europe/Kyiv');
  if (reply ->> 'box')::int <> 1 or reply ->> 'changed' <> 'false' then
    raise exception 'twice: %', reply;
  end if;
  r := public.review_words('Europe/Kyiv');
  if (r ->> 'due')::int <> 0 or jsonb_array_length(r -> 'words') <> 0 then
    raise exception 'nothing left today: %', r;
  end if;
  r := public.review_summary('Europe/Kyiv');
  if (r ->> 'due')::int <> 0 or (r ->> 'saved')::int <> 3 then
    raise exception 'summary: %', r;
  end if;
  if (select misses from public.saved_words where word = 'cheese') <> 1
    or (select reviews from public.saved_words where word = 'apple') <> 1 then
    raise exception 'counts';
  end if;
end $$;

-- case: an overdue word comes before a new one, and a higher step waits longer
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.saved_words (user_id, word, saved_at) values
  ('11111111-1111-1111-1111-111111111111', 'old', now() - interval '9 days'),
  ('11111111-1111-1111-1111-111111111111', 'late', now() - interval '20 days');
update public.saved_words set box = 3, due_on = current_date - 3 where word = 'late';
set local role authenticated;
do $$
declare
  r jsonb := public.review_words('UTC', 1);
  reply jsonb;
begin
  if (r ->> 'due')::int <> 2 or jsonb_array_length(r -> 'words') <> 1 or r -> 'words' -> 0 ->> 'word' <> 'late' then
    raise exception 'order: %', r;
  end if;
  reply := public.review_word('late', 'good', 'UTC');
  if (reply ->> 'box')::int <> 4 or (reply ->> 'due_on')::date <> (now() at time zone 'UTC')::date + 15 then
    raise exception 'step 4: %', reply;
  end if;
end $$;

-- case: FAIL the browser can't set a word's step itself
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
set local role authenticated;
insert into public.saved_words (word) values ('apple');
update public.saved_words set box = 6, due_on = current_date + 60 where word = 'apple';

-- case: FAIL the browser can't save a word with a step
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
set local role authenticated;
insert into public.saved_words (word, box) values ('apple', 6);

-- case: FAIL a word someone else saved can't be reviewed
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
insert into public.saved_words (user_id, word) values ('22222222-2222-2222-2222-222222222222', 'apple');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
set local role authenticated;
select public.review_word('apple', 'good', 'UTC');

-- case: FAIL an unknown answer is refused
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
set local role authenticated;
insert into public.saved_words (word) values ('apple');
select public.review_word('apple', 'perfect', 'UTC');

-- case: FAIL an unknown time zone is refused
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
set local role authenticated;
select public.review_words('Mars/Olympus');

-- case: FAIL a signed-out visitor can't review
set local role anon;
select public.review_words('UTC');
