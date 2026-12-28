-- A rematch puts the opponent in at once, so no "joined" or "invited" push covers it (Vadym, 2026-12-28): the opponent
-- now gets one of its own, under the same "duels" switch on the profile. A new duel game adds the trigger.

alter table public.push_outbox drop constraint push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check
  check (kind in ('duelInvite', 'duelJoined', 'duelRematch', 'streak'));

create function private.push_duel_rematch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.queue_push(new.opponent, 'duelRematch', jsonb_build_object(
    'game', tg_argv[0], 'id', new.id, 'name', public.public_name(new.creator) ->> 'name'));
  return null;
end;
$$;

revoke execute on function private.push_duel_rematch() from public, anon, authenticated;

create trigger push_duel_rematch after insert on public.duels
  for each row when (new.rematch_of is not null) execute function private.push_duel_rematch('word-builder');
create trigger push_duel_rematch after insert on public.memory_duels
  for each row when (new.rematch_of is not null) execute function private.push_duel_rematch('memory-match');
create trigger push_duel_rematch after insert on public.dice_duels
  for each row when (new.rematch_of is not null) execute function private.push_duel_rematch('word-dice');
create trigger push_duel_rematch after insert on public.swipe_duels
  for each row when (new.rematch_of is not null) execute function private.push_duel_rematch('swipe-cards');

select private.record_migration('20261228120100_rematch_push');
