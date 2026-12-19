-- Memory Match fixes (Vadym, 2026-12-19).
-- 1. Two cards in one language (two English or two Ukrainian) can never be a pair, so opening them is not a wrong pair
--    any more. They still turn back and still count as flips (for the pace check): mistakes should come from not knowing
--    a word, not from mixing up the languages. flip_memory_card keeps its arguments and reply.
-- 2. "End game": end_memory_run closes a run at once, and a duel turn ends unfinished (it can't be picked up again).

/*
  Flips card p_card (0-15) of a run. The first card of a pair: { card, text, lang, pair: false }. The second:
  { card, text, lang, pair: true, match, flips, wrong, done }, and when that was the last pair also { ms, paced,
  pairs: [{ en, uk }] (the board's words, to learn), best_ms (the player's best time before this board, or null) }.
  A found card, or the open one again, is an error. The clock starts at the first flip. Two cards that don't match
  are a wrong pair only when they are in different languages.
*/
create or replace function public.flip_memory_card(p_run uuid, p_card int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.memory_runs := public.memory_run_for(p_run);
  face jsonb;
  is_match boolean;
  is_wrong int;
  found smallint[];
  finished boolean;
  took int;
  is_paced boolean;
  previous int;
begin
  if p_card is null or p_card not between 0 and 15 or p_card = any(run.matched) or p_card = run.open_card then
    raise exception 'not a card to flip' using errcode = '22023';
  end if;
  face := public.memory_card(run, p_card);

  if run.open_card is null then
    update public.memory_runs set open_card = p_card, flips = flips + 1, first_flip_at = coalesce(first_flip_at, now()),
      last_at = now()
    where id = run.id;
    return face || jsonb_build_object('pair', false);
  end if;

  is_match := run.layout[p_card + 1] % 8 = run.layout[run.open_card + 1] % 8;
  -- Below 8 is an English card, 8 and up a Ukrainian one.
  is_wrong := (not is_match and (run.layout[p_card + 1] < 8) <> (run.layout[run.open_card + 1] < 8))::int;
  found := case when is_match then run.matched || array[run.open_card, p_card::smallint] else run.matched end;
  finished := cardinality(found) = 16;
  if finished then
    took := least(floor(extract(epoch from now() - run.first_flip_at) * 1000), 3600000)::int;
    is_paced := run.user_id is not null and took >= 300 * (run.flips + 1);
    if run.user_id is not null and not run.duel then
      select min(m.ms) into previous from public.memory_runs m
      where m.user_id = run.user_id and m.paced and not m.duel and m.id <> run.id;
    end if;
  end if;
  update public.memory_runs set
    matched = found,
    open_card = null,
    flips = flips + 1,
    wrong = wrong + is_wrong,
    last_at = now(),
    finished_at = case when finished then now() end,
    ms = took,
    paced = coalesce(is_paced, false)
  where id = run.id;

  if finished and run.duel_id is not null then
    update public.memory_duels set
      creator_ms = case when creator = run.user_id then took else creator_ms end,
      creator_wrong = case when creator = run.user_id then run.wrong else creator_wrong end,
      opponent_ms = case when opponent = run.user_id then took else opponent_ms end,
      opponent_wrong = case when opponent = run.user_id then run.wrong else opponent_wrong end
    where id = run.duel_id;
  end if;

  return face || jsonb_build_object('pair', true, 'match', is_match, 'flips', run.flips + 1,
    'wrong', run.wrong + is_wrong, 'done', finished)
    || case when finished then jsonb_build_object('ms', took, 'paced', is_paced, 'best_ms', previous,
      'pairs', (select jsonb_agg(jsonb_build_object('en', run.words[n], 'uk', run.faces[n]) order by n)
        from generate_series(1, 8) as n))
      else '{}'::jsonb end;
end;
$$;

-- Ends one of the caller's runs before the last pair (End game): the run is over (as if left for 30 minutes), and in a
-- duel the turn is over unfinished at once (as if left for 10 minutes), so it loses to any finished turn and can't be
-- picked up again. A run that is already over is an error.
create function public.end_memory_run(p_run uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  run public.memory_runs := public.memory_run_for(p_run);
  over timestamptz := now() - interval '10 minutes 1 second';
begin
  update public.memory_runs set open_card = null, last_at = now() - interval '31 minutes' where id = run.id;
  if run.duel_id is not null then
    update public.memory_duels set
      creator_started_at = case when creator = run.user_id and creator_ms is null then least(creator_started_at, over) else creator_started_at end,
      opponent_started_at = case when opponent = run.user_id and opponent_ms is null then least(opponent_started_at, over) else opponent_started_at end
    where id = run.duel_id;
  end if;
end;
$$;

revoke execute on function public.end_memory_run(uuid) from public;
grant execute on function public.end_memory_run(uuid) to anon, authenticated;

select private.record_migration('20261219110000_memory_fixes');
