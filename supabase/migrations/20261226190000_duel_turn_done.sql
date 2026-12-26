-- A duel turn that ran out of time shows as played as soon as its end is read (Vadym, 2026-12-26: in Word Dice and
-- Swipe Cards the player who played second saw no result after the duel, as Word Builder shows). A dice or swipe
-- duel side counted as 'done' only a few seconds after its clock ran out (the time words or answers still in flight
-- may arrive), so the duel page, read again the moment the turn ended, still said "playing" and offered "Continue"
-- instead of the result. The browser reads the end of a turn (finish_dice_run, finish_swipe_run) only after every
-- word or answer it sent was answered, so nothing more can come: the duel side is closed there at once, the same way
-- End game closes it (end_dice_run, end_swipe_run). Memory Match writes a turn's time when the last pair is found, and
-- Word Builder writes its result, so both were right already.

create or replace function public.finish_dice_run(p_run uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.dice_runs;
  previous int;
begin
  select * into run from public.dice_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if not public.dice_over(run) then
    raise exception 'round not over' using errcode = '22023';
  end if;
  -- A duel turn is over: its side of the duel shows the result from now on (as after End game).
  if run.duel_id is not null then
    update public.dice_duels set
      creator_started_at = case when creator = run.user_id
        then least(creator_started_at, now() - make_interval(secs => public.dice_seconds() + 6)) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id
        then least(opponent_started_at, now() - make_interval(secs => public.dice_seconds() + 6)) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.user_id is not null and not run.duel then
    select max(d.score) into previous from public.dice_runs d
    where d.user_id = run.user_id and not d.duel and not d.ended and d.id <> run.id and d.started_at < run.started_at;
  end if;
  return jsonb_build_object(
    'score', run.score,
    'words', coalesce((
      select jsonb_agg(jsonb_build_object('word', f.word, 'uk', w.translation_uk) order by f.n)
      from unnest(run.found) with ordinality as f(word, n)
      left join public.words w on w.word = f.word
    ), '[]'::jsonb),
    'counted', run.user_id is not null and not run.duel and not run.ended,
    'best', previous
  );
end;
$$;

create or replace function public.finish_swipe_run(p_run uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.swipe_runs;
  previous int;
begin
  select * into run from public.swipe_runs r where r.id = p_run and r.user_id is not distinct from auth.uid();
  if run.id is null then
    raise exception 'no such run' using errcode = '22023';
  end if;
  if not public.swipe_over(run) then
    raise exception 'round not over' using errcode = '22023';
  end if;
  -- A duel turn is over: its side of the duel shows the result from now on (as after End game).
  if run.duel_id is not null then
    update public.swipe_duels set
      creator_started_at = case when creator = run.user_id
        then least(creator_started_at, now() - make_interval(secs => public.swipe_seconds() + 6)) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id
        then least(opponent_started_at, now() - make_interval(secs => public.swipe_seconds() + 6)) else opponent_started_at end
    where id = run.duel_id;
  end if;
  if run.user_id is not null and not run.duel then
    select max(s.correct) into previous from public.swipe_runs s
    where s.user_id = run.user_id and not s.duel and not s.ended and s.paced and s.id <> run.id and s.started_at < run.started_at;
  end if;
  return jsonb_build_object(
    'correct', run.correct,
    'wrong', run.wrong,
    'mistakes', coalesce((
      select jsonb_agg(jsonb_build_object('word', w.word, 'definition', w.definition, 'shown', d.definition, 'yes', x.yes) order by x.n)
      from unnest(run.answers, run.cards[1:cardinality(run.answers)], run.shown[1:cardinality(run.answers)]) with ordinality as x(yes, card, shown, n)
      join public.swipe_cards w on w.id = x.card
      join public.swipe_cards d on d.id = x.shown
      where x.yes <> (x.card = x.shown)
    ), '[]'::jsonb),
    'counted', run.user_id is not null and not run.duel and not run.ended and run.paced,
    'best', previous
  );
end;
$$;

select private.record_migration('20261226190000_duel_turn_done');
