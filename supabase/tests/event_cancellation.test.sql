begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(25);

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000801'), ('00000000-0000-4000-8000-000000000802');
insert into public.users (id, display_name) select id, 'Cancellation fixture' from auth.users
where id in ('00000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000802');
insert into public.organizers (id, user_id, display_name) values
  ('00000000-0000-4000-8000-000000000811', '00000000-0000-4000-8000-000000000801', 'Organizer A'),
  ('00000000-0000-4000-8000-000000000812', '00000000-0000-4000-8000-000000000802', 'Organizer B');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000813', 'cancellation-fixture', 'Cancellation fixture');
insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
   capacity, registration_url, description)
select id::uuid, '00000000-0000-4000-8000-000000000811', '00000000-0000-4000-8000-000000000813',
  title, now() + days * interval '1 day', 'UTC', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture'
from (values
  ('00000000-0000-4000-8000-000000000821', 'To cancel', 2),
  ('00000000-0000-4000-8000-000000000822', 'Already started', 0),
  ('00000000-0000-4000-8000-000000000823', 'Reported legacy', 2),
  ('00000000-0000-4000-8000-000000000824', 'Still active', 2)
) as fixture(id, title, days);
insert into public.events
  (id, organizer_id, game_id, title, starts_at, cancelled_at, time_zone, country_code, format,
   capacity, registration_url, description)
values ('00000000-0000-4000-8000-000000000825', '00000000-0000-4000-8000-000000000811',
  '00000000-0000-4000-8000-000000000813', 'Cancelled before a past start',
  now() - interval '2 days', now() - interval '3 days', 'UTC', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture');
set local session_replication_role = replica;
insert into public.registration_reports (event_id, reported_by, declared_count)
values ('00000000-0000-4000-8000-000000000823', '00000000-0000-4000-8000-000000000801', 0);
set local session_replication_role = origin;
insert into public.event_views (event_id, visitor_hash)
values ('00000000-0000-4000-8000-000000000821', repeat('a',64));
insert into public.event_clicks (event_id, visitor_hash, src)
values ('00000000-0000-4000-8000-000000000821', repeat('a',64), 'direct');

set local role anon;
select throws_ok($$select public.cancel_event('00000000-0000-4000-8000-000000000821')$$,
  '42501', null, 'Anon cannot cancel');
select is_empty($$select * from public.cancelled_event_notice('00000000-0000-4000-8000-000000000821')$$,
  'The notice does not expose an active event');
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000802';
select is(public.cancel_event('00000000-0000-4000-8000-000000000821'), 'unavailable', 'Foreign events do not disclose state');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000801';
select is(public.cancel_event('00000000-0000-4000-8000-000000000822'), 'already_started', 'The start instant is inclusive');
select is(public.cancel_event('00000000-0000-4000-8000-000000000823'), 'report_exists', 'An existing zero prevents cancellation');
select is((public.save_registration_report('00000000-0000-4000-8000-000000000823', 4, null, 1)->>'status'), 'updated', 'The legacy report remains correctable');
select is(public.cancel_event('00000000-0000-4000-8000-000000000823'), 'report_exists', 'A positive report also prevents cancellation');
select throws_ok($$update public.events set cancelled_at = now() where title = 'To cancel'$$,
  '42501', null, 'Owner cannot write the cancellation column directly');
select ok(not has_column_privilege('authenticated', 'public.events', 'cancelled_at', 'INSERT'),
  'Owners cannot publish already cancelled');
select is(public.cancel_event('00000000-0000-4000-8000-000000000821'), 'cancelled', 'Owner can cancel before the start');
create temporary table first_cancellation as select cancelled_at from public.events where title = 'To cancel';
select is(public.cancel_event('00000000-0000-4000-8000-000000000821'), 'already_cancelled', 'Owner retry is idempotent');
select results_eq($$select cancelled_at from public.events where title = 'To cancel'$$,
  $$select cancelled_at from first_cancellation$$, 'Retry preserves the canonical timestamp');
select results_eq($$select views, clicks, declared_count, report_open, can_cancel
  from public.organizer_dashboard() where title = 'To cancel'$$,
  $$values (1::bigint, 1::bigint, null::integer, false, false)$$, 'Cancelled event keeps history and no report');
select is_empty($$update public.events set title = 'Should not change' where title = 'To cancel' returning id$$,
  'Owner cannot edit the cancelled event');
select is_empty($$update public.events set starts_at = now() + interval '7 days' where title = 'To cancel' returning id$$,
  'Owner cannot reschedule the cancelled event');
select throws_ok($$select public.save_registration_report('00000000-0000-4000-8000-000000000821', 0, null, null)$$,
  '42501', 'report_unavailable', 'A cancelled event cannot acquire a report');
select throws_ok($$select public.save_registration_report('00000000-0000-4000-8000-000000000825', 0, null, null)$$,
  '42501', 'report_unavailable', 'A cancelled event cannot acquire a report even after the reporting day opens');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000802';
select is(public.cancel_event('00000000-0000-4000-8000-000000000821'), 'unavailable', 'Foreign retries still disclose no state');
set local role anon;
select is_empty($$select registration_url from public.events where title = 'To cancel'$$, 'Guests cannot read the cancelled registration URL');
select results_eq($$select title from public.cancelled_event_notice('00000000-0000-4000-8000-000000000821')$$,
  $$values ('To cancel'::text)$$, 'Guests can read the narrow cancellation notice');
select results_eq($$select title from public.events where title in ('To cancel', 'Still active')$$,
  $$values ('Still active'::text)$$, 'Public discovery retains only the active result');
set local role service_role;
select is_empty(format($$select * from public.record_event_metrics('view', %L)$$,
  jsonb_build_array(jsonb_build_object('event_id', '00000000-0000-4000-8000-000000000821', 'visitor_hash', repeat('b',64), 'src', 'direct'))),
  'A new view cannot be stored after cancellation');
select is_empty(format($$select * from public.record_event_metrics('click', %L)$$,
  jsonb_build_array(jsonb_build_object('event_id', '00000000-0000-4000-8000-000000000821', 'visitor_hash', repeat('b',64), 'src', 'direct'))),
  'A new click cannot be stored after cancellation');
select is((select count(*) from public.event_views where event_id = '00000000-0000-4000-8000-000000000821'),
  1::bigint, 'The stored view count remains unchanged');
select is((select count(*) from public.event_clicks where event_id = '00000000-0000-4000-8000-000000000821'),
  1::bigint, 'The stored click count remains unchanged');
reset role;
select * from finish();
rollback;
