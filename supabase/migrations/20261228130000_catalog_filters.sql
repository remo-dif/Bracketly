-- A date filter matches the organizer's calendar date, independently of the visitor's timezone.
alter table public.events
  add column local_date date generated always as ((starts_at at time zone time_zone)::date) stored;

create index events_local_date_idx on public.events (local_date, starts_at, id);

-- Keep game labels readable when a game is retired after an event was published.
drop policy games_read_active on public.games;
create policy games_read_catalog on public.games for select to anon, authenticated
  using (is_active or exists (
    select 1 from public.events e
    where e.game_id = games.id and e.starts_at > now()
  ));
