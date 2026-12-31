-- Cases for fewer repeats (20261221130000_fresh_cards), run by `npm run test:sql`: a signed-in player is dealt what they
-- haven't seen yet before anything comes back. Each case fails with an error when a repeat comes too soon.
-- The rows that migrations load into traps (batch 2) are cleared at the start of each case, so a case sees only what it adds.

-- case: English Traps deals the traps a player hasn't seen before the ones from their last run
delete from public.traps;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.traps (topic, level, prompt, options, correct_index, explanation_uk, example_en)
select 'calque', 'A2', 'Trap ' || n || ' ___.', array['wrong', 'right', 'other', 'more'], 1, 'Пояснення.', 'An example.' from generate_series(1, 12) n;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  first jsonb := public.next_traps(public.start_traps_run(), 10);
  second jsonb := public.next_traps(public.start_traps_run(), 2);
begin
  if exists (select 1 from jsonb_array_elements(first) a, jsonb_array_elements(second) b where a ->> 'id' = b ->> 'id') then
    raise exception 'a trap came back before the unseen ones';
  end if;
end;
$$;
select 'unseen first' as traps
-- case: Picture Match deals every picture once before any comes back
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
create temporary table bank on commit drop as select count(*)::int / 10 as rounds from public.picture_words where active;
grant select on bank to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
begin
  for i in 1..(select rounds from bank) loop
    perform public.start_picture_run(null);
  end loop;
end;
$$;
reset role;
do $$
begin
  if (select count(distinct w) <> count(*) from public.picture_runs r, unnest(r.served) w) then
    raise exception 'a picture came back too soon';
  end if;
end;
$$;
select count(*) as rounds from public.picture_runs
-- case: Swipe Cards deals the cards a player hasn't answered before the ones they have
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  deck record;
begin
  for i in 1..3 loop
    select * into deck from public.swipe_deal();
    insert into public.swipe_runs (user_id, cards, shown, answers, correct)
    values ('11111111-1111-1111-1111-111111111111', deck.cards, deck.shown, array_fill(true, array[cardinality(deck.cards)]), cardinality(deck.cards));
  end loop;
  if (select count(distinct c) <> count(*) from public.swipe_runs r, unnest(r.cards) c) then
    raise exception 'a card came back too soon';
  end if;
end;
$$;
select count(*) as decks from public.swipe_runs
-- case: Memory Match puts words a player hasn't had on a board before the ones they have
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
insert into public.words (word, is_answer, translation_uk) values ('cat', true, 'кіт'), ('dog', true, 'пес'), ('sun', true, 'сонце'),
  ('tea', true, 'чай'), ('map', true, 'мапа'), ('egg', true, 'яйце'), ('box', true, 'коробка'), ('pen', true, 'ручка'),
  ('hat', true, 'капелюх'), ('cup', true, 'чашка'), ('bed', true, 'ліжко'), ('car', true, 'авто'), ('cow', true, 'корова'),
  ('fox', true, 'лис'), ('pig', true, 'свиня'), ('owl', true, 'сова');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare
  board record;
begin
  for i in 1..2 loop
    select * into board from public.memory_new_board('easy');
    insert into public.memory_runs (user_id, words, faces, layout)
    values ('11111111-1111-1111-1111-111111111111', board.words, board.faces, board.layout);
  end loop;
  if (select count(distinct w) <> 16 from public.memory_runs r, unnest(r.words) w) then
    raise exception 'a word came back too soon';
  end if;
end;
$$;
select count(*) as boards from public.memory_runs

-- case: rounds come in the dealing order, not the bank's (Listen, Phrasal, Irregular, Tense Detective, Verb Shuffle)
do $$
declare
  i int;
begin
  for i in 1..5 loop
    perform public.start_listen_run('word', 'beginner');
    perform public.start_phrasal_run('intermediate');
    perform public.start_irregular_run('advanced', 'uk');
    perform public.start_tense_run(1);
    perform public.start_verb_run('easy');
  end loop;
end $$;
-- Whether every round of a game lists its items as they sit in the bank (five random rounds never all do).
create temp view dealt as
  select 'listen' as game, r.id, x.i, b.n from public.listen_runs r, unnest(r.items) with ordinality as x(v, i)
    join (select text as k, row_number() over () as n from public.listen_items) as b on b.k = x.v
  union all
  select 'phrasal', r.id, x.i, b.n from public.phrasal_runs r, unnest(r.items) with ordinality as x(v, i)
    join (select sentence as k, row_number() over () as n from public.phrasal_items) as b on b.k = x.v
  union all
  select 'irregular', r.id, x.i, b.n from public.irregular_runs r, unnest(r.verbs) with ordinality as x(v, i)
    join (select base as k, row_number() over () as n from public.irregular_verbs) as b on b.k = x.v
  union all
  select 'tense', r.id, x.i, b.n from public.tense_runs r, unnest(r.items) with ordinality as x(v, i)
    join (select sentence as k, row_number() over () as n from public.tense_items) as b on b.k = x.v
  union all
  select 'verb', r.id, x.i, b.n from public.verb_runs r, unnest(r.items) with ordinality as x(v, i)
    join (select id as k, row_number() over () as n from public.verb_puzzles) as b on b.k = x.v;
do $$
declare
  sorted text;
begin
  select string_agg(game, ', ') into sorted
  from (
    select game, bool_and(in_order) as always
    from (select game, id, array_agg(n order by i) = array_agg(n order by n) as in_order from dealt group by game, id) as rounds
    group by game
  ) as games
  where always;
  if sorted is not null then raise exception 'dealt in bank order: %', sorted; end if;
  if (select count(distinct game) from dealt) <> 5 then raise exception 'a game dealt nothing'; end if;
end $$;
select true as ok
