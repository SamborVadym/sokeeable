-- Word Builder: a shared result's link gives the friend a different big word (Vadym, 2026-12-23, like Guess the Word).
-- The link opens the start page with `?skip=<big word>` (the shared text names the big word anyway); the friend's
-- first random round is never that word. Everything else is as in 20261221120000_fresh_big_words.

drop function public.random_round(text[], text[]);

create function public.random_round(p_known text[] default '{}', p_recent text[] default '{}', p_skip text default null)
returns jsonb
language sql
volatile
security definer
set search_path = ''
as $$
  with recent as (
    -- The newest 500 at most: more than there are big words, and a long list can't make the pick slow.
    select coalesce(p_recent[greatest(cardinality(p_recent) - 499, 1):], '{}') as words
  ),
  played as (
    select r.big_word, max(r.played_at) as at
    from public.word_builder_rounds r
    where r.user_id = auth.uid()
    group by r.big_word
  )
  select public.round_of(
    (
      select w.word
      from public.words w
      cross join recent
      left join played p on p.big_word = w.word
      where w.is_big
      order by
        w.word is not distinct from lower(p_skip),
        w.word = any(recent.words),
        p.at nulls first,
        array_position(recent.words, w.word) nulls first,
        random()
      limit 1
    ),
    p_known
  );
$$;

grant execute on function public.random_round(text[], text[], text) to anon, authenticated;

select private.record_migration('20261224001000_word_builder_share_link');
