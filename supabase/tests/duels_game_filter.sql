-- case: the duel list filters by game: the items, total and won / lost / drawn counts are that game's only
insert into public.words (word, is_answer, is_big, translation_uk) values ('trouble', false, true, null), ('cat', true, false, 'кіт'),
  ('dog', true, false, 'пес'), ('sun', true, false, 'сонце'), ('tea', true, false, 'чай'), ('map', true, false, 'мапа'),
  ('egg', true, false, 'яйце'), ('box', true, false, 'коробка'), ('pen', true, false, 'ручка');
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temp table board on commit drop as select * from public.memory_new_board('easy');
-- A won memory duel (30 s against 40 s) and a Word Builder duel that waits for the creator's turn.
insert into public.memory_duels (creator, opponent, joined_at, words, faces, layout, created_at, creator_started_at, creator_ms, creator_wrong,
  opponent_started_at, opponent_ms, opponent_wrong)
select '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', now(), words, faces, layout, now() - interval '1 hour',
  now(), 30000, 1, now(), 40000, 0 from board;
set local role authenticated;
select public.create_duel();
do $$
declare
  every jsonb := public.my_duels('all', 20, 0);
  memory jsonb := public.my_duels('all', 20, 0, 'memory-match');
  words jsonb := public.my_duels('all', 20, 0, 'word-builder');
  dice jsonb := public.my_duels('all', 20, 0, 'word-dice');
begin
  if (every ->> 'total')::int <> 2 or (every ->> 'won')::int <> 1 or (every ->> 'your_move')::int <> 1 then
    raise exception 'wrong list of every game: %', every;
  end if;
  if (memory ->> 'total')::int <> 1 or (memory ->> 'won')::int <> 1 or (memory ->> 'your_move')::int <> 0
    or memory -> 'items' -> 0 ->> 'game' <> 'memory-match' then
    raise exception 'wrong memory list: %', memory;
  end if;
  if (words ->> 'total')::int <> 1 or (words ->> 'won')::int <> 0 or (words ->> 'your_move')::int <> 1
    or words -> 'items' -> 0 ->> 'game' <> 'word-builder' then
    raise exception 'wrong Word Builder list: %', words;
  end if;
  if (dice ->> 'total')::int <> 0 or jsonb_array_length(dice -> 'items') <> 0 then
    raise exception 'wrong dice list: %', dice;
  end if;
  if (public.my_duels('finished', 20, 0, 'word-builder') ->> 'total')::int <> 0 then
    raise exception 'wrong finished Word Builder list';
  end if;
end $$;
select 'ok' as filtered

-- case: FAIL an unknown game
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.my_duels('all', 20, 0, 'chess')
