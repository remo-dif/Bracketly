begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(19);

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000701'),
  ('00000000-0000-4000-8000-000000000702');
insert into public.users (id, display_name) select id, 'Lifecycle fixture' from auth.users
where id in ('00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000702');
insert into public.organizers (id, user_id, display_name) values
  ('00000000-0000-4000-8000-000000000711', '00000000-0000-4000-8000-000000000701', 'Organizer A'),
  ('00000000-0000-4000-8000-000000000712', '00000000-0000-4000-8000-000000000702', 'Organizer B');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000713', 'lifecycle-fixture', 'Lifecycle fixture');

insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
   capacity, registration_url, description)
select id::uuid, '00000000-0000-4000-8000-000000000711', '00000000-0000-4000-8000-000000000713',
  title, date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + days * interval '1 day',
  'UTC', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture'
from (values
  ('00000000-0000-4000-8000-000000000721', 'Reported', -1),
  ('00000000-0000-4000-8000-000000000722', 'Upcoming', 2),
  ('00000000-0000-4000-8000-000000000723', 'Started', -1),
  ('00000000-0000-4000-8000-000000000724', 'Legacy', 2),
  ('00000000-0000-4000-8000-000000000725', 'Today', 0)
) as fixture(id, title, days);

-- Reproduce the legacy data shape as an administrative fixture, bypassing only
-- user write protections. The assertions below run as ordinary app roles.
set local session_replication_role = replica;
insert into public.registration_reports (event_id, reported_by, declared_count)
values ('00000000-0000-4000-8000-000000000724', '00000000-0000-4000-8000-000000000701', 0);
set local session_replication_role = origin;
insert into public.event_views (event_id, visitor_hash)
select '00000000-0000-4000-8000-000000000721', lpad(to_hex(n), 64, '0') from generate_series(1,2) n;
insert into public.event_clicks (event_id, visitor_hash, src)
select '00000000-0000-4000-8000-000000000721', lpad(to_hex(n), 64, '0'), 'catalog' from generate_series(1,3) n;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000701';
select is((public.save_registration_report('00000000-0000-4000-8000-000000000721', 0, null, null)->>'status'), 'created', 'An initial zero report is created');
select throws_ok($$update public.events set starts_at = now() + interval '7 days' where title = 'Reported'$$,
  'P0001', 'event_schedule_reported', 'Zero locks rescheduling');
select is((public.save_registration_report('00000000-0000-4000-8000-000000000721', 4, null, 1)->>'status'), 'updated', 'Zero can be corrected to four');
select throws_ok($$update public.events set starts_at = now() + interval '7 days' where title = 'Reported'$$,
  'P0001', 'event_schedule_reported', 'A positive report also locks rescheduling');
select results_eq($$select views, clicks, declared_count, report_open from public.organizer_dashboard()
  where title = 'Reported'$$, $$values (2::bigint, 3::bigint, 4, true)$$, 'Historical metrics and correction action remain intact');
select is((public.save_registration_report('00000000-0000-4000-8000-000000000721', 5, null, 2)->>'status'), 'updated', 'The same report remains correctable');
select results_eq($$select declared_count from public.registration_reports where event_id = '00000000-0000-4000-8000-000000000721'$$,
  $$values (5)$$, 'Exactly one report retains the corrected value');
select throws_ok($$update public.events set starts_at = now() - interval '1 second' where title = 'Upcoming'$$,
  'P0001', 'event_schedule_future', 'The proposed schedule must be future');
select lives_ok($$update public.events set starts_at = starts_at + interval '1 day' where title = 'Upcoming'$$, 'Upcoming events can move');
select throws_ok($$update public.events set starts_at = now() + interval '7 days' where title = 'Started'$$,
  'P0001', 'event_schedule_started', 'Started events cannot become upcoming');
select throws_ok($$update public.events set starts_at = starts_at - interval '1 day' where title = 'Started'$$,
  'P0001', 'event_schedule_started', 'Started events cannot move to another past date');
select throws_ok($$update public.events set time_zone = 'Pacific/Honolulu' where title = 'Started'$$,
  'P0001', 'event_schedule_started', 'Timezone-only changes are locked');
select lives_ok($$update public.events set description = 'Updated', starts_at = starts_at, time_zone = time_zone where title = 'Reported'$$,
  'An unchanged schedule permits descriptive edits');
select results_eq($$select time_zone, local_date from public.events where title = 'Reported' and description = 'Updated'$$,
  $$select 'UTC'::text, (now() at time zone 'UTC')::date - 1$$, 'The original timezone and local date are preserved');
select throws_ok($$select public.save_registration_report('00000000-0000-4000-8000-000000000725', 0, null, null)$$,
  '42501', null, 'Initial reports stay closed on the scheduled local day');
select is((public.save_registration_report('00000000-0000-4000-8000-000000000724', 2, null, 1)->>'status'), 'updated', 'A legacy future report remains correctable');
select throws_ok($$update public.events set starts_at = starts_at + interval '1 day' where title = 'Legacy'$$,
  'P0001', 'event_schedule_reported', 'A legacy future event cannot move again');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000702';
select is_empty($$update public.events set starts_at = starts_at + interval '1 day' where title = 'Upcoming' returning id$$,
  'Another organizer cannot change the schedule');
set local role anon;
select results_eq($$select title from public.events where title in ('Reported', 'Started', 'Upcoming') order by title$$,
  $$values ('Upcoming'::text)$$, 'Historical events stay out of public discovery');
reset role;
select * from finish();
rollback;
