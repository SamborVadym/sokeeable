-- Cases for sign-up fields (20261218160000_signup_profile), run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: a new account takes the nickname, names, level, language, daily goal and leaderboard choice from sign-up
insert into auth.users (id, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111',
   '{"role":"teacher","nickname":" Olena_K ","first_name":"  Olena   Maria ","last_name":"Kovalenko-Shevchenko","english_level":"intermediate","ui_language":"en","daily_goal":15,"show_on_leaderboards":false}');
select nickname = 'Olena_K' and first_name = 'Olena Maria' and last_name = 'Kovalenko-Shevchenko' and english_level = 'intermediate'
  and ui_language = 'en' and preferences = '{"dailyGoal":15}'::jsonb and role = 'teacher' and not show_on_leaderboards as ok
from public.profiles
-- case: a daily goal from before 5, 10 and 15 is left out
insert into auth.users (id, raw_user_meta_data) values ('11111111-1111-1111-1111-111111111111', '{"daily_goal":3}');
select preferences = '{}'::jsonb as ok
from public.profiles
-- case: values that are not allowed are left out, and the account is still made
insert into auth.users (id, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', '{"nickname":"admin","first_name":"<b>","last_name":"1","english_level":"guru","ui_language":"de","daily_goal":"99"}');
select nickname is null and first_name is null and last_name is null and english_level is null and ui_language is null
  and preferences = '{}'::jsonb and show_on_leaderboards as ok
from public.profiles
-- case: a nickname taken meanwhile (any letter case) leaves the new account without one
insert into auth.users (id, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', '{"nickname":"Olena"}'),
  ('22222222-2222-2222-2222-222222222222', '{"nickname":"olena","first_name":"Ann","english_level":"advanced"}');
select nickname is null and first_name is null and english_level = 'advanced' as ok
from public.profiles where id = '22222222-2222-2222-2222-222222222222'
-- case: a held nickname is not given to another new account
insert into auth.users (id, raw_user_meta_data) values ('11111111-1111-1111-1111-111111111111', '{"nickname":"Olena"}');
update public.profiles set nickname = 'Olena_2';
insert into auth.users (id, raw_user_meta_data) values ('22222222-2222-2222-2222-222222222222', '{"nickname":"OLENA"}');
select nickname is null as ok from public.profiles where id = '22222222-2222-2222-2222-222222222222'
-- case: a visitor checks nicknames before signing up
insert into auth.users (id, raw_user_meta_data) values ('11111111-1111-1111-1111-111111111111', '{"nickname":"Olena"}');
set local role anon;
select public.nickname_available('Taras') and not public.nickname_available('OLENA') and not public.nickname_available('ab')
  and not public.nickname_available('Admin') and not public.nickname_available('bad name') and not public.nickname_available(null) as ok
-- case: a held nickname is not available to others, but is to the person who gave it up
insert into auth.users (id, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', '{"nickname":"Olena"}'), ('22222222-2222-2222-2222-222222222222', '{}');
update public.profiles set nickname = 'Olena_2' where id = '11111111-1111-1111-1111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select not public.nickname_available('olena') as other_blocked,
  (select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true)) is not null
  and public.nickname_available('olena') and public.nickname_available('Olena_2') as owner_free
