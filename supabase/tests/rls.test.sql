begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(34);

select is(
  (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relrowsecurity and c.relname in
     ('users', 'games', 'organizers', 'events', 'event_views', 'event_clicks', 'registration_reports')),
  7::bigint, 'RLS is enabled on all seven tables'
);

select ok(pg_catalog.has_function_privilege('anon', 'public.organizer_dashboard(integer,uuid)', 'EXECUTE') is false,
  'Guests cannot execute organizer_dashboard');
select ok(pg_catalog.has_function_privilege('authenticated', 'public.organizer_dashboard(integer,uuid)', 'EXECUTE'),
  'Authenticated users can execute organizer_dashboard');
select ok(pg_catalog.has_function_privilege('anon', 'public.save_registration_report(uuid,integer,text)', 'EXECUTE') is false,
  'Guests cannot execute save_registration_report');
select ok(pg_catalog.has_function_privilege('authenticated', 'public.save_registration_report(uuid,integer,text)', 'EXECUTE'),
  'Authenticated users can execute save_registration_report');
select ok(pg_catalog.has_function_privilege('anon', 'public.record_event_metrics(text,jsonb)', 'EXECUTE') is false,
  'Guests cannot execute record_event_metrics');
select ok(pg_catalog.has_function_privilege('authenticated', 'public.record_event_metrics(text,jsonb)', 'EXECUTE') is false,
  'Authenticated users cannot execute record_event_metrics');
select ok(pg_catalog.has_function_privilege('service_role', 'public.record_event_metrics(text,jsonb)', 'EXECUTE'),
  'Service role can execute record_event_metrics');

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');
insert into public.users (id, display_name) select id, 'Fixture user' from auth.users
where id in ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002');
insert into public.organizers (id, user_id, display_name) values
  ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000001', 'Organizer A'),
  ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000002', 'Organizer B');
insert into public.games (id, slug, name, is_active) values
  ('00000000-0000-4000-8000-000000000021', 'fixture-active', 'Active', true),
  ('00000000-0000-4000-8000-000000000022', 'fixture-inactive', 'Inactive', false);
insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format, capacity, registration_url, description)
select event_id::uuid, organizer::uuid, '00000000-0000-4000-8000-000000000021', title,
  now() + delta, 'Europe/Rome', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture event'
from (values
  ('00000000-0000-4000-8000-000000000031', '00000000-0000-4000-8000-000000000011', 'A past', interval '-2 days'),
  ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000012', 'B past', interval '-2 days'),
  ('00000000-0000-4000-8000-000000000033', '00000000-0000-4000-8000-000000000012', 'B upcoming', interval '2 days'),
  ('00000000-0000-4000-8000-000000000034', '00000000-0000-4000-8000-000000000011', 'A upcoming', interval '2 days')
) as fixtures(event_id, organizer, title, delta);
insert into public.registration_reports (event_id, reported_by, declared_count)
values ('00000000-0000-4000-8000-000000000032', '00000000-0000-4000-8000-000000000002', 5);

set local role service_role;
insert into public.event_clicks (event_id, visitor_hash, src)
values ('00000000-0000-4000-8000-000000000031', repeat('a', 64), 'catalog');
insert into public.event_views (event_id, visitor_hash)
values ('00000000-0000-4000-8000-000000000031', repeat('a', 64));
reset role;

set local role anon;
select results_eq(
  $$select title from public.events where game_id = '00000000-0000-4000-8000-000000000021' order by title$$,
  $$values ('A upcoming'::text), ('B upcoming'::text)$$, 'Guests can read upcoming events only');
select results_eq(
  $$select slug from public.games where slug like 'fixture-%'$$,
  $$values ('fixture-active'::text)$$, 'Guests can read active games only');
select throws_ok($$update public.events set title = 'Unauthorized'$$, '42501', null, 'Guests cannot edit events');
select throws_ok($$select * from public.event_clicks$$, '42501', null, 'Guests cannot read raw clicks');
select throws_ok($$insert into public.event_views (event_id, visitor_hash)
  values ('00000000-0000-4000-8000-000000000031', repeat('a', 64))$$,
  '42501', null, 'Guests cannot write raw views');
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
select results_eq($$select display_name from public.organizers$$, $$values ('Organizer A'::text)$$,
  'Organizer A cannot read the private organizer profile of B');
select is((select count(*) from public.users), 1::bigint, 'A can only read their own user profile');
select is((select count(*) from public.events where title = 'A past'), 1::bigint, 'A can read their expired event');
select is_empty($$update public.events set title = 'Unauthorized' where title = 'B upcoming' returning id$$,
  'Organizer A cannot modify Organizer B’s event');
select results_eq($$update public.events set title = 'A updated' where title = 'A upcoming' returning title$$,
  $$values ('A updated'::text)$$, 'Organizer A can update their own event');
select throws_ok($$insert into public.events
  (organizer_id, game_id, title, starts_at, time_zone, country_code, format, capacity, registration_url, description)
  values ('00000000-0000-4000-8000-000000000012', '00000000-0000-4000-8000-000000000021',
    'Wrong owner', now() + interval '1 day', 'Europe/Rome', 'IT', 'online', 10, 'https://example.com', 'Fixture')$$,
  '42501', null, 'A cannot publish under B’s organizer ID');
select lives_ok($$insert into public.events
  (organizer_id, game_id, title, starts_at, time_zone, country_code, format, capacity, registration_url, description)
  values ('00000000-0000-4000-8000-000000000011', '00000000-0000-4000-8000-000000000021',
    'New event', now() + interval '1 day', 'Europe/Rome', 'IT', 'online', 10, 'https://example.com', 'Fixture')$$,
  'A can publish a manual event');
select is_empty($$select * from public.registration_reports$$, 'A cannot read B’s report');
select is_empty($$update public.registration_reports set declared_count = 0
  where event_id = '00000000-0000-4000-8000-000000000032' returning id$$, 'A cannot change B’s report');
select throws_ok($$insert into public.registration_reports (event_id, declared_count)
  values ('00000000-0000-4000-8000-000000000034', 0)$$,
  '42501', null, 'A cannot report an upcoming event');
select lives_ok($$insert into public.registration_reports (event_id, declared_count)
  values ('00000000-0000-4000-8000-000000000031', 2)$$, 'A can report a past event');
select results_eq($$update public.registration_reports set declared_count = 3 returning declared_count$$,
  $$values (3)$$, 'A can correct their own report');
select throws_ok($$select * from public.event_views$$, '42501', null, 'A cannot read raw views');
select throws_ok($$insert into public.event_clicks (event_id, visitor_hash, src)
  values ('00000000-0000-4000-8000-000000000031', repeat('a', 64), 'catalog')$$,
  '42501', null, 'A cannot write raw clicks');
reset role;

delete from auth.users where id = '00000000-0000-4000-8000-000000000001';
select is_empty($$select id from public.users where id = '00000000-0000-4000-8000-000000000001'$$,
  'Deleting the Auth account removes its application profile');
select is_empty($$select id from public.organizers where id = '00000000-0000-4000-8000-000000000011'$$,
  'Deleting the Auth account removes its organizer profile');
select is_empty($$select id from public.events where organizer_id = '00000000-0000-4000-8000-000000000011'$$,
  'Deleting the Auth account removes its events');
select is_empty($$select id from public.event_clicks where event_id = '00000000-0000-4000-8000-000000000031'$$,
  'Deleting the event removes its clicks');
select is_empty($$select id from public.event_views where event_id = '00000000-0000-4000-8000-000000000031'$$,
  'Deleting the event removes its views');
select is_empty($$select id from public.registration_reports where event_id = '00000000-0000-4000-8000-000000000031'$$,
  'Deleting the event removes its report');
select is((select declared_count from public.registration_reports
  where event_id = '00000000-0000-4000-8000-000000000032'), 5, 'Deleting A preserves B’s data');

select * from finish();
rollback;
