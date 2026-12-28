begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(3);

insert into auth.users (id) values ('00000000-0000-4000-8000-000000000201');
insert into public.users (id, display_name) values ('00000000-0000-4000-8000-000000000201', 'Catalog fixture');
insert into public.organizers (id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000201', 'Catalog fixture');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000203', 'catalog-fixture', 'Catalog fixture');
insert into public.events
  (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
   capacity, registration_url, description)
values ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000202',
  '00000000-0000-4000-8000-000000000203', 'Late evening',
  (((now() at time zone 'UTC')::date + 2) + time '23:30') at time zone 'UTC',
  'Europe/Rome', 'IT', 'online', 32, 'https://example.com/signup', 'Fixture');
update public.games set is_active = false where slug = 'catalog-fixture';

set local role anon;
select results_eq($$select name from public.games where slug = 'catalog-fixture'$$,
  $$values ('Catalog fixture'::text)$$, 'An already published event retains its game label');
select results_eq($$select local_date from public.events where id = '00000000-0000-4000-8000-000000000204'$$,
  $$select (now() at time zone 'UTC')::date + 3$$, 'An event date is computed in the event timezone');
select results_eq($$
  select e.title from public.events e join public.games g on g.id = e.game_id
  where g.slug = 'catalog-fixture' and e.country_code = 'IT' and e.format = 'online'
    and e.local_date = (now() at time zone 'UTC')::date + 3
$$, $$values ('Late evening'::text)$$, 'All four guest filters can match the same event');
reset role;
select * from finish();
rollback;
