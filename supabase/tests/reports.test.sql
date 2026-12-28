begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000401'),
  ('00000000-0000-4000-8000-000000000402');
insert into public.users (id, display_name) values
  ('00000000-0000-4000-8000-000000000401', 'Organizer A'),
  ('00000000-0000-4000-8000-000000000402', 'Organizer B');
insert into public.organizers (id, user_id, display_name) values
  ('00000000-0000-4000-8000-000000000411', '00000000-0000-4000-8000-000000000401', 'Organizer A'),
  ('00000000-0000-4000-8000-000000000412', '00000000-0000-4000-8000-000000000402', 'Organizer B');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000403', 'report-fixture', 'Report fixture');

insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
   capacity, registration_url, description)
select id::uuid, owner_id::uuid, '00000000-0000-4000-8000-000000000403',
  title, (((now() at time zone 'Pacific/Auckland')::date + days) + local_time) at time zone 'Pacific/Auckland',
  'Pacific/Auckland', 'IT', 'online'::public.event_format, 32, 'https://example.com/signup', 'Fixture'
from (values
  ('00000000-0000-4000-8000-000000000421', '00000000-0000-4000-8000-000000000411', 'A yesterday', -1, time '23:59'),
  ('00000000-0000-4000-8000-000000000422', '00000000-0000-4000-8000-000000000411', 'A today', 0, time '00:00'),
  ('00000000-0000-4000-8000-000000000423', '00000000-0000-4000-8000-000000000412', 'B yesterday', -1, time '23:59')
) as fixture(id, owner_id, title, days, local_time);

insert into public.event_views (event_id, visitor_hash)
select '00000000-0000-4000-8000-000000000421', lpad(to_hex(n), 64, '0') from generate_series(1,2) n;
insert into public.event_clicks (event_id, visitor_hash, src)
select '00000000-0000-4000-8000-000000000421', lpad(to_hex(n), 64, '0'), 'catalog' from generate_series(1,3) n;

set local role anon;
select throws_ok($$select * from public.organizer_dashboard()$$, '42501', null, 'Guests cannot read the dashboard');
select throws_ok($$select public.save_registration_report(null, 0, null)$$, '42501', null, 'Guests cannot submit reports');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select is_empty($$select * from public.organizer_dashboard()$$, 'A user without an organizer sees no aggregates');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000401';
select is((select count(*) from public.organizer_dashboard()), 2::bigint, 'A sees only their own rows');
select is_empty($$select * from public.organizer_dashboard(target_event => '00000000-0000-4000-8000-000000000423')$$,
  'Passing B’s event ID cannot reveal its metrics');
select results_eq($$select views, clicks, declared_count, report_open from public.organizer_dashboard()
  where title = 'A yesterday'$$, $$values (2::bigint, 3::bigint, null::integer, true)$$,
  'Metrics count separately and a missing report is null after local midnight');
select results_eq($$select report_open, opens_on from public.organizer_dashboard() where title = 'A today'$$,
  $$select false, (now() at time zone 'Pacific/Auckland')::date + 1$$,
  'Reporting stays closed until tomorrow in the event timezone');
select throws_ok($$select public.save_registration_report('00000000-0000-4000-8000-000000000422', 0, null)$$,
  '42501', null, 'A cannot submit on the event’s local date');
select throws_ok($$select public.save_registration_report('00000000-0000-4000-8000-000000000423', 0, null)$$,
  '42501', null, 'A cannot submit for B’s event');
select is(public.save_registration_report('00000000-0000-4000-8000-000000000421', 0, 'Initial'),
  true, 'An explicit zero creates the first report');
select is((select declared_count from public.organizer_dashboard() where title = 'A yesterday'),
  0, 'Zero is returned as a declaration');
select is(public.save_registration_report('00000000-0000-4000-8000-000000000421', 4, 'Corrected'),
  false, 'A correction updates the existing report');
select results_eq($$select declared_count, note from public.registration_reports$$,
  $$values (4, 'Corrected'::text)$$, 'A correction leaves exactly one row with the updated values');
select results_eq($$select title from public.events where is_second_publication$$,
  $$values ('A today'::text)$$, 'Only the second manual publication was marked');
reset role;
select * from finish();
rollback;
