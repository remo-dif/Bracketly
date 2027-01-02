create table public.account_analytics_cleanup (
  id uuid primary key default gen_random_uuid(),
  event_ids uuid[] not null,
  requested_at timestamptz not null default now()
);

alter table public.account_analytics_cleanup enable row level security;
revoke all on public.account_analytics_cleanup from public, anon, authenticated, service_role;
grant select, delete on public.account_analytics_cleanup to service_role;

create function public.capture_account_analytics_cleanup() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  owned_events uuid[];
begin
  -- Freeze the organizer's FK parent before taking the snapshot and cascading.
  perform 1 from public.users where id = old.id for update;
  select id into owner_id from public.organizers where user_id = old.id for update;
  if found then
    select array_agg(id order by id) into owned_events from public.events where organizer_id = owner_id;
    if owned_events is not null then
      insert into public.account_analytics_cleanup (event_ids) values (owned_events);
    end if;
  end if;
  return old;
end;
$$;

revoke all on function public.capture_account_analytics_cleanup() from public, anon, authenticated;

create trigger capture_account_analytics_cleanup before delete on auth.users
for each row execute function public.capture_account_analytics_cleanup();
