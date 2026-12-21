-- A random Word Builder round deals a big word the player hasn't played yet. A plain random pick repeated soon: from
-- 175 big words a repeat is likely after about 15 rounds. Now the pick skips the big words the browser played lately
-- (`p_recent`, oldest first, kept in the tab) and, signed in, prefers the words the account never played, then the one
-- played longest ago. Once every word was played, the cycle starts again from the oldest.

drop function public.random_round(text[]);

create function public.random_round(p_known text[] default '{}', p_recent text[] default '{}')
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
        w.word = any(recent.words),
        p.at nulls first,
        array_position(recent.words, w.word) nulls first,
        random()
      limit 1
    ),
    p_known
  );
$$;

grant execute on function public.random_round(text[], text[]) to anon, authenticated;

select private.record_migration('20261221120000_fresh_big_words');
