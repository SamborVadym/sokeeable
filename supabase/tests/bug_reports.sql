-- Cases for bug reports and their screenshots, run by `npm run test:sql` (see scripts/test-sql.mjs).

-- case: a signed-out visitor sends a report with two screenshots; nobody can read it through the API
grant insert on storage.objects to anon; grant usage on sequence storage.objects_id_seq to anon;
set local role anon; select set_config('request.jwt.claim.sub', '', true);
create temporary table report on commit drop as
  select public.submit_bug_report('The timer froze at 0:12.', '', '/word-dice', 'Mozilla/5.0', '390x844', 'uk', 'dark', 2) as id;
insert into storage.objects (bucket_id, name) values ('bug-screenshots', (select id from report)::text || '/1.webp');
insert into storage.objects (bucket_id, name) values ('bug-screenshots', (select id from report)::text || '/2.webp');
reset role;
select user_id is null as signed_out, email is null as no_email, screenshots,
  (select count(*) from storage.objects where bucket_id = 'bug-screenshots') as files
from public.bug_reports
-- case: FAIL a signed-out visitor can't read the reports
set local role anon;
select * from public.bug_reports
-- case: a member sends a report with an email, reads only their own, and the bucket stays private
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.submit_bug_report('Mine: the menu does not open.', 'ann@example.com', '/stats', 'UA', '1280x800', 'en', 'light', 0);
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
select public.submit_bug_report('Someone else''s report text.', '', '/', 'UA', '1280x800', 'en', 'light', 0);
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
create temporary table seen on commit drop as select description, email from public.bug_reports;
reset role;
select description, email, (select public from storage.buckets where id = 'bug-screenshots') as public_bucket from seen
-- case: FAIL more screenshots than the report announced
grant insert on storage.objects to anon; grant usage on sequence storage.objects_id_seq to anon;
set local role anon; select set_config('request.jwt.claim.sub', '', true);
create temporary table report on commit drop as
  select public.submit_bug_report('One picture only, please.', '', '/', 'UA', '390x844', 'uk', 'dark', 1) as id;
insert into storage.objects (bucket_id, name) values ('bug-screenshots', (select id from report)::text || '/1.webp');
insert into storage.objects (bucket_id, name) values ('bug-screenshots', (select id from report)::text || '/2.webp')
-- case: FAIL a screenshot into a folder that is not a report
grant insert on storage.objects to anon; grant usage on sequence storage.objects_id_seq to anon;
set local role anon; select set_config('request.jwt.claim.sub', '', true);
insert into storage.objects (bucket_id, name) values ('bug-screenshots', '33333333-3333-3333-3333-333333333333/1.webp')
-- case: FAIL a screenshot more than 15 minutes after the report
grant insert on storage.objects to anon; grant usage on sequence storage.objects_id_seq to anon;
set local role anon; select set_config('request.jwt.claim.sub', '', true);
create temporary table report on commit drop as
  select public.submit_bug_report('Late screenshot test here.', '', '/', 'UA', '390x844', 'uk', 'dark', 1) as id;
reset role;
update public.bug_reports set created_at = now() - interval '16 minutes';
set local role anon;
insert into storage.objects (bucket_id, name) values ('bug-screenshots', (select id from report)::text || '/1.webp')
-- case: a guest may add screenshots to a report, but still no photo
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
grant insert on storage.objects to authenticated; grant usage on sequence storage.objects_id_seq to authenticated;
set local role authenticated; select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
create temporary table report on commit drop as
  select public.submit_bug_report('A guest found this bug.', '', '/memory-match', 'UA', '390x844', 'uk', 'dark', 1) as id;
insert into storage.objects (bucket_id, name) values ('bug-screenshots', (select id from report)::text || '/1.webp');
reset role;
select count(*) from storage.objects
-- case: FAIL a guest still can't upload a photo
insert into auth.users (id, is_anonymous) values ('99999999-9999-9999-9999-999999999999', true);
grant insert on storage.objects to authenticated; grant usage on sequence storage.objects_id_seq to authenticated;
set local role authenticated; select set_config('request.jwt.claim.sub', '99999999-9999-9999-9999-999999999999', true);
insert into storage.objects (bucket_id, name) values ('avatars', '99999999-9999-9999-9999-999999999999/a.webp')
-- case: FAIL a description that is too short
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.submit_bug_report('Broken', '', '/', 'UA', '390x844', 'uk', 'dark', 0)
-- case: FAIL an email address that isn't one
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.submit_bug_report('The page went blank.', 'not an email', '/', 'UA', '390x844', 'uk', 'dark', 0)
-- case: FAIL four screenshots
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.submit_bug_report('The page went blank.', '', '/', 'UA', '390x844', 'uk', 'dark', 4)
-- case: FAIL a page that is not a path of the site
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.submit_bug_report('The page went blank.', '', 'https://example.com', 'UA', '390x844', 'uk', 'dark', 0)
-- case: FAIL a sixth report from one member within an hour
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.submit_bug_report('Report number ' || n || ' here.', '', '/', 'UA', '390x844', 'uk', 'dark', 0) from generate_series(1, 6) n
-- case: five reports from one member within an hour are fine
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select count(public.submit_bug_report('Report number ' || n || ' here.', '', '/', 'UA', '390x844', 'uk', 'dark', 0)) from generate_series(1, 5) n
-- case: FAIL the 21st signed-out report within an hour
set local role anon; select set_config('request.jwt.claim.sub', '', true);
select public.submit_bug_report('Report number ' || n || ' here.', '', '/', 'UA', '390x844', 'uk', 'dark', 0) from generate_series(1, 21) n
-- case: FAIL nobody can write a report straight into the table
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
insert into public.bug_reports (description, page, user_agent, screen, language, theme) values ('Straight in, no limits.', '/', 'UA', '1x1', 'en', 'dark')
-- case: deleting the account keeps the report without the sender or their email
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111');
set local role authenticated; select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
select public.submit_bug_report('The profile page is empty.', 'ann@example.com', '/profile', 'UA', '390x844', 'uk', 'dark', 0);
select public.delete_my_account();
reset role;
select description, user_id, email from public.bug_reports
