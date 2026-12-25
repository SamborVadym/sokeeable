-- played_results (what counts as one finished result, per game) read every game table from end to end on each call,
-- for one player too: as an SQL function it was planned once for any p_user, and `p_user is null or user_id = p_user`
-- can't use an index that way. my_activity, my_achievements and my_totals call it on the home page and around every
-- round. As plpgsql with a custom plan it reads only that player's rows. The queries themselves are unchanged.
-- A later migration that changes played_results keeps `language plpgsql` and both `set` lines
-- (supabase/tests/played_results.sql checks it).
create or replace function public.played_results(p_user uuid)
returns table (played_at timestamptz, game text)
language plpgsql
stable
set search_path = ''
-- Planned for the player asked about every time, never with one plan for any player (that one reads whole tables).
set plan_cache_mode = force_custom_plan
as $$
begin
  return query
    select r.played_at, 'word-builder' from public.word_builder_rounds r
    where (p_user is null or r.user_id = p_user) and public.round_played(r)
    union all
    select t.played_at, 'typing-speed-test' from public.typing_tests t
    where (p_user is null or t.user_id = p_user) and t.wpm > 0
    union all
    select r.last_at, 'english-traps' from public.traps_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.correct > 0
    union all
    select r.last_at, 'grammar-quiz' from public.grammar_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.correct > 0
    union all
    select r.last_at, 'sentence-builder' from public.sentence_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.answered >= 10 and r.solved > 0
      and not r.practice
    union all
    select r.finished_at, 'memory-match' from public.memory_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null
    union all
    select r.finished_at, 'picture-match' from public.picture_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and r.correct > 0
    union all
    select r.started_at, 'word-dice' from public.dice_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and cardinality(r.found) > 0
      and not r.ended and r.started_at <= now() - make_interval(secs => public.dice_seconds())
    union all
    select r.started_at, 'swipe-cards' from public.swipe_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.correct > 0
      and not r.ended and public.swipe_over(r)
    union all
    select r.finished_at, 'guess-the-word' from public.guess_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.solved and not r.ended
    union all
    select r.finished_at, 'listen-and-type' from public.listen_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks ~ '[rc]'
    union all
    select r.finished_at, 'phrasal-verbs' from public.phrasal_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks like '%r%'
    union all
    select r.finished_at, 'my-mistakes' from public.mistake_runs r
    where (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended and r.marks ~ '[rc]'
    union all
    select r.finished_at, 'irregular-verbs' from public.irregular_runs r
    where r.user_id is not null and (p_user is null or r.user_id = p_user) and r.finished_at is not null and not r.ended
      and r.marks like '%r%';
end;
$$;
revoke execute on function public.played_results(uuid) from public, anon, authenticated;

select private.record_migration('20261225170000_played_results_uses_indexes');
