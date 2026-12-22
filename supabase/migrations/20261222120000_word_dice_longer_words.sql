-- Word Dice: words of 3 to 10 letters (Vadym, 2026-12-22: "animation" couldn't be made, the limit was 7). A word over
-- 7 letters scores the same as a 7-letter word (5 points): Vadym wanted longer words allowed, not worth more.
-- Run before 20261222120100_word_dice_long_words, which adds the longer words to the list.

alter table public.dice_words drop constraint dice_words_word_check;
alter table public.dice_words add constraint dice_words_word_check check (word ~ '^[a-z]{3,10}$');

-- Points for a word: one for each letter after the second, at most 5 (3 letters 1 ... 7 to 10 letters 5). Internal.
create or replace function public.dice_points(p_word text)
returns int
language sql
immutable
set search_path = ''
as $$
  select case when length(p_word) between 3 and 10 then least(length(p_word), 7) - 2 else 0 end;
$$;

/*
  A word made on the board: p_path is the tiles in order (0-15, row by row; any tiles, each once). Reply: { ok: true,
  word, points, score, words } or { ok: false, word, reason: 'path' (no tiles, or a tile used twice) | 'short' (under 3
  letters) | 'long' (over 10 letters) | 'found' (already found) | 'unknown' (not in the dictionary) | 'fast' (more than
  2 words a second on average: not a person) | 'time' (the round is over) }. Someone else's run, or no run, is an error.
*/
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
begin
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
    return jsonb_build_object('ok', false, 'word', spelled, 'reason', 'unknown');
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
  return jsonb_build_object('ok', true, 'word', spelled, 'points', points, 'score', run.score + points,
    'words', cardinality(run.found) + 1);
end;
$$;

select private.record_migration('20261222120000_word_dice_longer_words');
