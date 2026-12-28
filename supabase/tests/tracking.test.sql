begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);

insert into auth.users (id) values ('00000000-0000-4000-8000-000000000301');
insert into public.users (id, display_name) values ('00000000-0000-4000-8000-000000000301', 'Tracking fixture');
insert into public.organizers (id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000301', 'Tracking fixture');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000303', 'tracking-fixture', 'Tracking fixture');
insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
   capacity, registration_url, description)
values ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000302',
  '00000000-0000-4000-8000-000000000303', 'Tracking fixture', now() + interval '1 day',
  'Europe/Rome', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture');

set local role anon;
select throws_ok($$select * from public.record_event_metrics('view', '[]')$$,
  '42501', null, 'Guests cannot call the metrics write function');
reset role;
set local role authenticated;
select throws_ok($$select * from public.record_event_metrics('click', '[]')$$,
  '42501', null, 'Authenticated clients cannot call the metrics write function');
reset role;
set local role service_role;
prepare track(text, text, text) as
  select * from public.record_event_metrics($1, jsonb_build_array(jsonb_build_object(
    'event_id', '00000000-0000-4000-8000-000000000304', 'visitor_hash', $2, 'src', $3)));

select results_eq($$execute track('view', repeat('a',64), 'catalog')$$,
  $$values ('00000000-0000-4000-8000-000000000304'::uuid, 'catalog'::text)$$, 'A valid view is recorded');
select is_empty($$execute track('view', repeat('a',64), 'catalog')$$, 'Replayed views are ignored');
select results_eq($$execute track('click', repeat('a',64), 'catalog')$$,
  $$values ('00000000-0000-4000-8000-000000000304'::uuid, 'catalog'::text)$$, 'A view does not suppress a click');
select is_empty($$execute track('click', repeat('a',64), 'direct')$$, 'Changing the source cannot bypass deduplication');
select is_empty($$execute track('click', repeat('b',64), 'unsupported')$$, 'Unrecognized sources are rejected');
insert into public.event_clicks (event_id, visitor_hash, src)
select '00000000-0000-4000-8000-000000000304', lpad(to_hex(n), 64, '0'), 'catalog'
from generate_series(1,119) n;
select is_empty($$execute track('click', repeat('b',64), 'catalog')$$, 'The event rate limit rejects additional clicks');
reset role;
deallocate track;
select * from finish();
rollback;
