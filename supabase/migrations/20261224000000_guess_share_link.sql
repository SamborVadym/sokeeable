-- Guess the Word: a shared result's link gives the friend a different word (Vadym, 2026-12-23). The link opens the start
-- page and names only a group of words (`?skip=<0-31>`, about one word in 32), never the word, so nobody can read the
-- sharer's word from it. The friend's first round is never a word of that group: practice skips the group, and when
-- today's word of the day is in it (a shared word of the day), "Word of the day" deals a practice word instead.

/*
  The group of a hidden word, 0 to 31: the same rule as wordGroup in src/games/guess-the-word/utils/share.ts
  (h = h * 31 + the letter's code, modulo 1000003, for each letter; then modulo 32).
*/
create function public.guess_word_group(p_word text)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  h int := 0;
  i int;
begin
  for i in 1 .. length(p_word) loop
    h := (h * 31 + ascii(substr(p_word, i, 1))) % 1000003;
  end loop;
  return h % 32;
end;
$$;

revoke execute on function public.guess_word_group(text) from public;

drop function public.start_guess_run(boolean, text[]);

/*
  Starts a round: guess_run_view. p_skip: the group of a friend's shared word (or null); no word of it is ever dealt.
  p_daily: today's word of the day (an account gets its round of today back, still on or over, so it is played once),
  unless it is of the group p_skip; else a practice word: never one of the group p_skip, one
  the tab hasn't had lately (p_recent, oldest first) and the account hasn't had (its latest 400 rounds), else the one
  had longest ago, never today's word of the day.
*/
create function public.start_guess_run(p_daily boolean default false, p_recent text[] default '{}', p_skip int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.guess_player();
  today date := public.guess_today();
  run public.guess_runs;
  picked text;
begin
  if me is null then
    -- Signed-out rounds are kept only while they are played.
    delete from public.guess_runs where user_id is null and last_at < now() - interval '2 hours';
  elsif (select count(*) from public.guess_runs where user_id = me and started_at > now() - interval '1 day') >= 300 then
    raise exception 'too many runs today' using errcode = '54000';
  end if;
  if coalesce(p_daily, false) and public.guess_word_group(public.guess_daily_word(today)) is distinct from p_skip then
    if me is not null then
      select * into run from public.guess_runs r where r.user_id = me and r.daily = today;
      if run.id is not null then
        return public.guess_run_view(run);
      end if;
    end if;
    insert into public.guess_runs (user_id, word, daily) values (me, public.guess_daily_word(today), today) returning * into run;
    return public.guess_run_view(run);
  end if;
  select w.word into picked
  from public.guess_words w
  left join (
    select x.word, max(x.started_at) as at
    from (select r.word, r.started_at from public.guess_runs r where me is not null and r.user_id = me order by r.started_at desc limit 400) as x
    group by x.word
  ) as seen on seen.word = w.word
  order by public.guess_word_group(w.word) is not distinct from p_skip,
    array_position((coalesce(p_recent, '{}'::text[]))[1:500], w.word) nulls first,
    w.word = public.guess_daily_word(today), seen.at nulls first, random()
  limit 1;
  insert into public.guess_runs (user_id, word) values (me, picked) returning * into run;
  return public.guess_run_view(run);
end;
$$;

revoke execute on function public.start_guess_run(boolean, text[], int) from public;
grant execute on function public.start_guess_run(boolean, text[], int) to anon, authenticated;

select private.record_migration('20261224000000_guess_share_link');
