-- Cases for telling a duel's creator that it was accepted, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: my_duels says who created a duel and when the other player joined
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
create temporary table duel on commit drop as select public.create_dice_duel() as id;
do $$
begin
  if public.my_duels() -> 'items' -> 0 ->> 'role' <> 'creator' or public.my_duels() -> 'items' -> 0 -> 'joined_at' <> 'null'::jsonb then
    raise exception 'before joining: %', public.my_duels();
  end if;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222', true);
select public.join_dice_duel((select id from duel));
do $$
begin
  if public.my_duels() -> 'items' -> 0 ->> 'role' <> 'opponent' or public.my_duels() -> 'items' -> 0 ->> 'joined_at' is null then
    raise exception 'the opponent: %', public.my_duels();
  end if;
end $$;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111', true);
select public.my_duels() -> 'items' -> 0 ->> 'role' as role, public.my_duels() -> 'items' -> 0 ->> 'joined_at' is not null as joined
