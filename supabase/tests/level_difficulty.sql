-- Cases for English Traps and Swipe Cards following the player's English level (20261226150000_level_difficulty), run by
-- `npm run test:sql`.

-- case: English Traps deals the level's traps first: A2 to a beginner, B2 to an advanced player, a mix with no level
delete from public.traps;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', lv, 'Trap ' || lv || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.'
from generate_series(1, 12) n cross join unnest(array['A2', 'B2']) lv;
set local role anon;
do $$
declare
  low jsonb := public.next_traps(public.start_traps_run(), 10, 'beginner');
  high jsonb := public.next_traps(public.start_traps_run(), 10, 'advanced');
  mid jsonb := public.next_traps(public.start_traps_run(), 10, 'upper-intermediate');
  plain jsonb := public.next_traps(public.start_traps_run(), 20);
begin
  if exists (select 1 from jsonb_array_elements(low) t where t ->> 'level' <> 'A2') then
    raise exception 'a beginner got a harder trap';
  end if;
  if exists (select 1 from jsonb_array_elements(high) t where t ->> 'level' <> 'B2') then
    raise exception 'an advanced player got an easier trap';
  end if;
  if exists (select 1 from jsonb_array_elements(mid) t where t ->> 'level' <> 'B2') then
    raise exception 'upper-intermediate should play B2 (and B1) first';
  end if;
  if (select count(distinct t ->> 'level') from jsonb_array_elements(plain) t) <> 2 then
    raise exception 'with no level the traps come from the whole bank';
  end if;
end;
$$;
select 'by level' as traps

-- case: English Traps tops up a set from the nearest level when the level's range runs short
delete from public.traps;
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', lv, 'Trap ' || lv || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.'
from generate_series(1, 6) n cross join unnest(array['A2', 'B1', 'B2']) lv;
set local role anon;
do $$
declare
  got jsonb := public.next_traps(public.start_traps_run(), 10, 'beginner');
begin
  if jsonb_array_length(got) <> 10 then raise exception 'not a full set'; end if;
  if (select count(*) from jsonb_array_elements(got) t where t ->> 'level' = 'A2') <> 6 then
    raise exception 'the level''s own traps should all come first';
  end if;
  if exists (select 1 from jsonb_array_elements(got) t where t ->> 'level' = 'B2') then
    raise exception 'the nearest level should top up first';
  end if;
end;
$$;
select 'topped up' as traps

-- case: a Swipe Cards deck follows the tier: easy cards for a beginner, no easy ones for an advanced player, the whole
-- bank for a duel (no tier)
create temp table decks on commit drop as
select 'low' as who, d.* from public.swipe_deal(1) d
union all select 'high', d.* from public.swipe_deal(3) d
union all select 'duel', d.* from public.swipe_deal() d;
select
  (select bool_and(w.level = 1) from decks, unnest(cards) c join public.swipe_cards w on w.id = c where who = 'low') as low_easy,
  (select bool_and(w.level >= 2) from decks, unnest(cards) c join public.swipe_cards w on w.id = c where who = 'high') as high_harder,
  (select count(distinct w.level) = 3 from decks, unnest(cards) c join public.swipe_cards w on w.id = c where who = 'duel') as duel_mixed,
  (select bool_and(cardinality(cards) = 100) from decks) as full_decks
from (select 1) x
where (select bool_and(w.level = 1) from decks, unnest(cards) c join public.swipe_cards w on w.id = c where who = 'low')
  and (select bool_and(w.level >= 2) from decks, unnest(cards) c join public.swipe_cards w on w.id = c where who = 'high')
  and (select count(distinct w.level) = 3 from decks, unnest(cards) c join public.swipe_cards w on w.id = c where who = 'duel')

-- case: a solo Swipe Cards round deals by the level it is sent, and still starts with no level
set local role anon;
create temp table got on commit drop as
select public.start_swipe_run('beginner') as low, public.start_swipe_run() as plain;
grant select on got to anon;
reset role;
do $$
begin
  if exists (
    select 1 from got, jsonb_array_elements(low -> 'cards') c join public.swipe_cards w on w.word = c ->> 'word' where w.level <> 1
  ) then
    raise exception 'a beginner''s round has a harder card';
  end if;
  if (select jsonb_array_length(plain -> 'cards') from got) <> 100 then raise exception 'a round with no level failed'; end if;
end;
$$;
select 'solo by level' as swipe

-- case: FAIL the deal can't be called from the browser
set local role anon;
select public.swipe_deal(1);
