create type public.event_format as enum ('online', 'in_person');
create type public.event_source as enum ('manual', 'startgg');

create table public.users (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  avatar_url text,
  locale text not null default 'it' check (locale in ('it', 'en', 'fr')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organizers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references public.users on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.organizers on delete cascade,
  game_id uuid not null references public.games,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  starts_at timestamptz not null check (isfinite(starts_at)),
  time_zone text not null check (
    time_zone ~ '^(UTC|[A-Za-z_]+(/[A-Za-z0-9_+-]+)+)$'
    and (starts_at at time zone time_zone) is not null
  ),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  format public.event_format not null,
  capacity integer not null check (capacity > 0),
  registration_url text not null check (
    char_length(registration_url) <= 2048 and registration_url ~ '^https://[^[:space:]]+$'
  ),
  description text not null check (char_length(btrim(description)) between 1 and 500),
  source public.event_source not null default 'manual',
  external_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((source = 'manual' and external_id is null) or
         (source = 'startgg' and external_id is not null and btrim(external_id) <> '')),
  unique (source, external_id)
);

create index events_organizer_idx on public.events (organizer_id);
create index events_catalog_idx on public.events (starts_at, id);
create index events_game_date_idx on public.events (game_id, starts_at);
create index events_country_date_idx on public.events (country_code, starts_at);
create index events_format_date_idx on public.events (format, starts_at);

create table public.event_views (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events on delete cascade,
  viewed_at timestamptz not null default now(),
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  src text check (src ~ '^[a-z0-9_-]{1,32}$')
);

create table public.event_clicks (
  id bigint generated always as identity primary key,
  event_id uuid not null references public.events on delete cascade,
  clicked_at timestamptz not null default now(),
  visitor_hash text not null check (visitor_hash ~ '^[0-9a-f]{64}$'),
  src text not null check (src ~ '^[a-z0-9_-]{1,32}$')
);

create index event_views_event_date_idx on public.event_views (event_id, viewed_at);
create index event_clicks_event_date_idx on public.event_clicks (event_id, clicked_at);

create table public.registration_reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique references public.events on delete cascade,
  reported_by uuid not null default auth.uid() references public.users on delete cascade,
  declared_count integer not null check (declared_count >= 0),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

do $$
declare table_name text;
begin
  foreach table_name in array array['users', 'games', 'organizers', 'events',
    'event_views', 'event_clicks', 'registration_reports']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
  end loop;

  foreach table_name in array array['users', 'games', 'organizers', 'events', 'registration_reports']
  loop
    execute format('create trigger touch_updated_at before update on public.%I
      for each row execute function public.touch_updated_at()', table_name);
  end loop;
end;
$$;

grant select on public.games, public.events to anon, authenticated;
grant select on public.users, public.organizers, public.registration_reports to authenticated;
grant insert (id, display_name, avatar_url, locale),
  update (display_name, avatar_url, locale) on public.users to authenticated;
grant insert (display_name), update (display_name) on public.organizers to authenticated;
grant insert (organizer_id, game_id, title, starts_at, time_zone, country_code, format,
  capacity, registration_url, description),
  update (game_id, title, starts_at, time_zone, country_code, format,
  capacity, registration_url, description) on public.events to authenticated;
grant insert (event_id, declared_count, note), update (declared_count, note)
  on public.registration_reports to authenticated;
grant select, insert on public.event_views, public.event_clicks to service_role;

create policy users_select_own on public.users for select to authenticated
  using (id = (select auth.uid()));
create policy users_insert_own on public.users for insert to authenticated
  with check (id = (select auth.uid()));
create policy users_update_own on public.users for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy games_read_active on public.games for select to anon, authenticated
  using (is_active);

create policy organizers_read_own on public.organizers for select to authenticated
  using (user_id = (select auth.uid()));
create policy organizers_insert_own on public.organizers for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy organizers_update_own on public.organizers for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy events_read_upcoming on public.events for select to anon, authenticated
  using (starts_at > now());
create policy events_read_own on public.events for select to authenticated
  using (exists (select 1 from public.organizers o where o.id = organizer_id and o.user_id = (select auth.uid())));
create policy events_insert_own on public.events for insert to authenticated
  with check (exists (select 1 from public.organizers o where o.id = organizer_id and o.user_id = (select auth.uid())));
create policy events_update_own on public.events for update to authenticated
  using (exists (select 1 from public.organizers o where o.id = organizer_id and o.user_id = (select auth.uid())))
  with check (exists (select 1 from public.organizers o where o.id = organizer_id and o.user_id = (select auth.uid())));

create policy reports_read_own on public.registration_reports for select to authenticated
  using (reported_by = (select auth.uid()) and exists (
    select 1 from public.events e join public.organizers o on o.id = e.organizer_id
    where e.id = event_id and o.user_id = (select auth.uid())
  ));
create policy reports_insert_own_past_event on public.registration_reports for insert to authenticated
  with check (reported_by = (select auth.uid()) and exists (
    select 1 from public.events e join public.organizers o on o.id = e.organizer_id
    where e.id = event_id and o.user_id = (select auth.uid())
      and (now() at time zone e.time_zone)::date > (e.starts_at at time zone e.time_zone)::date
  ));
create policy reports_update_own_past_event on public.registration_reports for update to authenticated
  using (reported_by = (select auth.uid()) and exists (
    select 1 from public.events e join public.organizers o on o.id = e.organizer_id
    where e.id = event_id and o.user_id = (select auth.uid())
      and (now() at time zone e.time_zone)::date > (e.starts_at at time zone e.time_zone)::date
  ));
