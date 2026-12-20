-- Daily goal options are now 5, 10 or 15 results a day (Vadym: 3 games was too little). Sign-up accepts only these
-- (DAILY_GOALS in src/utils/settings.ts), and saved goals move up a step each: 1 -> 5, 3 -> 10, 5 -> 15.

update public.profiles
set preferences = jsonb_set(
  preferences,
  '{dailyGoal}',
  to_jsonb(case preferences ->> 'dailyGoal' when '1' then 5 when '3' then 10 else 15 end)
)
where preferences ->> 'dailyGoal' in ('1', '3', '5');

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  chosen_role text := meta ->> 'role';
  chosen_level text := meta ->> 'english_level';
  chosen_goal text := meta ->> 'daily_goal';
  nick text := nullif(btrim(coalesce(meta ->> 'nickname', '')), '');
  first text := nullif(regexp_replace(btrim(coalesce(meta ->> 'first_name', '')), '\s+', ' ', 'g'), '');
  last text := nullif(regexp_replace(btrim(coalesce(meta ->> 'last_name', '')), '\s+', ' ', 'g'), '');
  new_language text := case when meta ->> 'ui_language' in ('uk', 'en') then meta ->> 'ui_language' end;
  -- Shown unless the person said no (Google sign-ups and older forms send nothing).
  new_show boolean := coalesce(meta ->> 'show_on_leaderboards', '') <> 'false';
  new_role text;
  new_level text;
  new_preferences jsonb;
begin
  new_role := case when chosen_role in ('student', 'teacher') then chosen_role end;
  new_level := case
    when chosen_level in ('beginner', 'elementary', 'pre-intermediate', 'intermediate', 'upper-intermediate', 'advanced')
      then chosen_level
  end;
  -- The same values as the app's daily goal setting (DAILY_GOALS in src/utils/settings.ts).
  new_preferences := case when chosen_goal in ('5', '10', '15') then jsonb_build_object('dailyGoal', chosen_goal::int) else '{}'::jsonb end;
  begin
    insert into public.profiles (id, role, english_level, ui_language, preferences, show_on_leaderboards, nickname, first_name, last_name)
    values (new.id, new_role, new_level, new_language, new_preferences, new_show, nick, first, last);
  exception when unique_violation or check_violation then
    -- Taken meanwhile, held, or not allowed: the account is still made; the app asks for a nickname after sign-in.
    insert into public.profiles (id, role, english_level, ui_language, preferences, show_on_leaderboards)
    values (new.id, new_role, new_level, new_language, new_preferences, new_show);
  end;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

select private.record_migration('20261220090000_daily_goal_5_10_15');
