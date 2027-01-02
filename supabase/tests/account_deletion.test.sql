begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(8);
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



insert into public.event_views (event_id, visitor_hash)
values ('00000000-0000-4000-8000-000000000423', repeat('a',64));
insert into public.event_clicks (event_id, visitor_hash, src)
values ('00000000-0000-4000-8000-000000000423', repeat('b',64), 'direct');
insert into public.registration_reports (event_id, reported_by, declared_count)
values
  ('00000000-0000-4000-8000-000000000421', '00000000-0000-4000-8000-000000000401', 0),
  ('00000000-0000-4000-8000-000000000423', '00000000-0000-4000-8000-000000000402', 2);

select ok(not has_table_privilege('authenticated', 'public.account_analytics_cleanup', 'SELECT')
  and not has_table_privilege('anon', 'public.account_analytics_cleanup', 'SELECT')
  and not has_table_privilege('service_role', 'public.account_analytics_cleanup', 'INSERT'),
  'Only authorized operators can read cleanup entries');
delete from auth.users where id = '00000000-0000-4000-8000-000000000401';
select results_eq($$select event_ids from public.account_analytics_cleanup$$,
  $$values (array['00000000-0000-4000-8000-000000000421', '00000000-0000-4000-8000-000000000422']::uuid[])$$,
  'The durable queue contains exactly the deleted organizer event IDs');
select is_empty($$select id from public.users where id = '00000000-0000-4000-8000-000000000401'$$,
  'The account profile cascades');
select results_eq($$select user_id from public.organizers$$,
  $$values ('00000000-0000-4000-8000-000000000402'::uuid)$$, 'Only the other organizer remains');
select results_eq($$select title from public.events$$, $$values ('B yesterday'::text)$$,
  'Only the other organizer event remains');
select results_eq($$select declared_count from public.registration_reports$$,
  $$values (2)$$, 'Only the other organizer report remains');
select results_eq($$select event_id, visitor_hash from public.event_views$$,
  $$values ('00000000-0000-4000-8000-000000000423'::uuid, repeat('a',64))$$,
  'Only the other organizer view remains');
select results_eq($$select event_id, src from public.event_clicks$$,
  $$values ('00000000-0000-4000-8000-000000000423'::uuid, 'direct'::text)$$,
  'Only the other organizer click remains');
select * from finish();
rollback;
