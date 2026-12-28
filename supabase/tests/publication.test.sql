begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

insert into auth.users (id) values ('00000000-0000-4000-8000-000000000101');
insert into public.users (id, display_name) values ('00000000-0000-4000-8000-000000000101', 'Publisher');
insert into public.organizers (id, user_id, display_name)
values ('00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000101', 'Publisher');
insert into public.games (id, slug, name)
values ('00000000-0000-4000-8000-000000000103', 'publication-fixture', 'Publication fixture');

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000101';
prepare publish(uuid) as
  insert into public.events
    (id, organizer_id, game_id, title, starts_at, time_zone, country_code, format,
     capacity, registration_url, description)
  values ($1, '00000000-0000-4000-8000-000000000102', '00000000-0000-4000-8000-000000000103',
    'Publication fixture', now() + interval '1 day', 'Europe/Rome', 'IT', 'online',
    16, 'https://example.com/signup', 'Fixture')
  on conflict (id) do nothing;

select lives_ok($$
  execute publish('00000000-0000-4000-8000-000000000111');
  execute publish('00000000-0000-4000-8000-000000000112');
  execute publish('00000000-0000-4000-8000-000000000113');
  execute publish('00000000-0000-4000-8000-000000000114');
  execute publish('00000000-0000-4000-8000-000000000115');
$$, 'An organizer can publish five events within an hour');
select throws_ok($$execute publish('00000000-0000-4000-8000-000000000116')$$,
  'P0001', 'publication_rate_limit', 'The sixth publication is rejected');
select lives_ok($$execute publish('00000000-0000-4000-8000-000000000111')$$,
  'Replaying a successful submission works even at the rate limit');
select is((select count(*) from public.events where organizer_id = '00000000-0000-4000-8000-000000000102'),
  5::bigint, 'The rejected insert and replay add no rows');
select lives_ok($$update public.events set title = 'Updated fixture'
  where id = '00000000-0000-4000-8000-000000000111'$$, 'Editing does not use a publication slot');

reset role;
update public.games set is_active = false where id = '00000000-0000-4000-8000-000000000103';
set local role authenticated;
select throws_ok($$execute publish('00000000-0000-4000-8000-000000000117')$$,
  'P0001', 'inactive_event_game', 'An inactive game cannot be selected for a new event');
reset role;
deallocate publish;
select * from finish();
rollback;
