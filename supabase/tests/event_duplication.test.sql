begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(14);

insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000901'), ('00000000-0000-4000-8000-000000000902');
insert into public.users (id, display_name) select id, 'Duplication fixture' from auth.users
where id in ('00000000-0000-4000-8000-000000000901', '00000000-0000-4000-8000-000000000902');
insert into public.organizers (id, user_id, display_name) values
  ('00000000-0000-4000-8000-000000000911', '00000000-0000-4000-8000-000000000901', 'Organizer A'),
  ('00000000-0000-4000-8000-000000000912', '00000000-0000-4000-8000-000000000902', 'Organizer B');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000913', 'duplication-fixture', 'Duplication fixture');
insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
   capacity, registration_url, description, source, external_id, created_at)
values
  ('00000000-0000-4000-8000-000000000921', '00000000-0000-4000-8000-000000000911',
   '00000000-0000-4000-8000-000000000913', 'Historical occurrence', now() - interval '3 days', 'UTC', 'IT',
   'online', 32, 'https://example.com/old-report', 'Description', 'startgg', 'external-fixture', now() - interval '5 days'),
  ('00000000-0000-4000-8000-000000000922', '00000000-0000-4000-8000-000000000911',
   '00000000-0000-4000-8000-000000000913', 'Cancelled occurrence', now() + interval '3 days', 'UTC', 'IT',
   'online', 32, 'https://example.com/old-cancelled', 'Description', 'manual', null, now() - interval '5 days');
insert into public.event_views (event_id, visitor_hash)
values ('00000000-0000-4000-8000-000000000921', repeat('a',64));
insert into public.event_clicks (event_id, visitor_hash, src)
values ('00000000-0000-4000-8000-000000000921', repeat('a',64), 'direct');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000901';
select is((public.save_registration_report('00000000-0000-4000-8000-000000000921', 0, 'Fixture', null)->>'status'), 'created', 'Source has an explicit zero report');
select is(public.cancel_event('00000000-0000-4000-8000-000000000922'), 'cancelled', 'Second source is cancelled');
select is((select count(*) from public.events where organizer_id = '00000000-0000-4000-8000-000000000911' and id in (
  '00000000-0000-4000-8000-000000000921','00000000-0000-4000-8000-000000000922')), 2::bigint,
  'Owner can read sources in either protected lifecycle state');

prepare publish_occurrence(uuid, uuid, text) as
  insert into public.events
    (id, organizer_id, game_id, title, description, starts_at, time_zone, country_code, format, capacity, registration_url)
  select $1, organizer_id, game_id, title, description, now() + interval '7 days', time_zone, country_code, format, capacity, $3
  from public.events where id = $2 and organizer_id = '00000000-0000-4000-8000-000000000911'
  on conflict (id) do nothing returning id;

select results_eq($$execute publish_occurrence('00000000-0000-4000-8000-000000000931',
  '00000000-0000-4000-8000-000000000921', 'https://example.com/new-report')$$,
  $$values ('00000000-0000-4000-8000-000000000931'::uuid)$$, 'Reported source can publish a new occurrence');
select is_empty($$execute publish_occurrence('00000000-0000-4000-8000-000000000931',
  '00000000-0000-4000-8000-000000000921', 'https://example.com/replay')$$, 'Replay of the same ID performs no insert or update');
select results_eq($$execute publish_occurrence('00000000-0000-4000-8000-000000000932',
  '00000000-0000-4000-8000-000000000922', 'https://example.com/new-cancelled')$$,
  $$values ('00000000-0000-4000-8000-000000000932'::uuid)$$, 'Cancelled source can publish a separate active occurrence');
select results_eq($$select source::text, external_id, registration_url, cancelled_at from public.events
  where id = '00000000-0000-4000-8000-000000000931'$$,
  $$values ('manual'::text, null::text, 'https://example.com/new-report'::text, null::timestamptz)$$,
  'Imported identity, original link and cancellation do not carry over');
select results_eq($$select views, clicks, declared_count, report_open from public.organizer_dashboard()
  where id = '00000000-0000-4000-8000-000000000931'$$,
  $$values (0::bigint, 0::bigint, null::integer, false)$$, 'New occurrence has zero traffic and a missing report');
select results_eq($$select views, clicks, declared_count from public.organizer_dashboard()
  where id = '00000000-0000-4000-8000-000000000921'$$,
  $$values (1::bigint, 1::bigint, 0::integer)$$, 'Original metrics and explicit zero are intact');
select ok((select created_at > now() - interval '1 minute' from public.events
  where id = '00000000-0000-4000-8000-000000000931'), 'The duplicate gets a fresh creation timestamp');
select is(public.cancel_event('00000000-0000-4000-8000-000000000931'), 'cancelled', 'New occurrence can be cancelled independently');
select ok((select cancelled_at is null from public.events
  where id = '00000000-0000-4000-8000-000000000921'), 'Cancelling the duplicate leaves the original state unchanged');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000902';
select is_empty($$select id from public.events where organizer_id = '00000000-0000-4000-8000-000000000912'
  and id = '00000000-0000-4000-8000-000000000932'$$, 'Public visibility does not satisfy the ownership query');
set local role anon;
select results_eq($$select id from public.events where title = 'Cancelled occurrence'$$,
  $$values ('00000000-0000-4000-8000-000000000932'::uuid)$$, 'The active duplicate is public and the cancelled source stays hidden');
reset role;
deallocate publish_occurrence;
select * from finish();
rollback;
