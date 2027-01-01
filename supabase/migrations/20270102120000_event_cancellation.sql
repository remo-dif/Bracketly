alter table public.events add column cancelled_at timestamptz;

alter policy events_read_upcoming on public.events
  using (cancelled_at is null and starts_at > now());
alter policy events_update_own on public.events
  using (cancelled_at is null and exists (
    select 1 from public.organizers o where o.id = organizer_id and o.user_id = (select auth.uid())
  ));

create function public.reject_cancelled_event_edits() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception using errcode = 'P0001', message = 'event_cancelled';
end;
$$;
revoke all on function public.reject_cancelled_event_edits() from public, anon, authenticated;
create trigger reject_cancelled_event_edits before update on public.events
for each row when (old.cancelled_at is not null) execute function public.reject_cancelled_event_edits();

create function public.cancel_event(target_event uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  requester uuid := auth.uid();
  owned_event public.events%rowtype;
  checked_at timestamptz;
begin
  if requester is null then
    return 'unavailable';
  end if;
  select e.* into owned_event
  from public.events e join public.organizers o on o.id = e.organizer_id
  where e.id = target_event and o.user_id = requester
  for no key update of e;
  if not found then return 'unavailable'; end if;
  if owned_event.cancelled_at is not null then return 'already_cancelled'; end if;

  checked_at := clock_timestamp();
  if owned_event.starts_at <= checked_at then return 'already_started'; end if;
  if exists (select 1 from public.registration_reports r where r.event_id = target_event) then
    return 'report_exists';
  end if;

  update public.events set cancelled_at = checked_at where id = target_event;
  return 'cancelled';
end;
$$;
revoke all on function public.cancel_event(uuid) from public, anon, authenticated;
grant execute on function public.cancel_event(uuid) to authenticated;

-- The public notice exposes only the identity and original schedule. Public
-- table policies continue to exclude cancelled events and their signup URLs.
create function public.cancelled_event_notice(target_event uuid)
returns table (id uuid, title text, starts_at timestamptz, time_zone text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.starts_at, e.time_zone from public.events e
  where e.id = target_event and e.cancelled_at is not null
    and e.cancelled_at < e.starts_at
$$;
revoke all on function public.cancelled_event_notice(uuid) from public, anon, authenticated;
grant execute on function public.cancelled_event_notice(uuid) to anon, authenticated;

create or replace function public.enforce_initial_report_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  scheduled public.events%rowtype;
  requester uuid := auth.uid();
begin
  select e.* into scheduled
  from public.events e join public.organizers o on o.id = e.organizer_id
  where e.id = new.event_id and (requester is null or o.user_id = requester)
  for no key update of e;
  if not found or scheduled.cancelled_at is not null
    or (clock_timestamp() at time zone scheduled.time_zone)::date <= scheduled.local_date then
    raise exception using errcode = '42501', message = 'report_unavailable';
  end if;
  return new;
end;
$$;

-- The existing metrics RPC takes its advisory locks in event order, then
-- inserts. These guards serialize the write with cancellation on the event row.
create function public.skip_cancelled_event_metrics() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  cancelled timestamptz;
begin
  select e.cancelled_at into cancelled from public.events e
  where e.id = new.event_id for no key update;
  if cancelled is not null then return null; end if;
  return new;
end;
$$;
revoke all on function public.skip_cancelled_event_metrics() from public, anon, authenticated;
create trigger skip_cancelled_event_views before insert on public.event_views
for each row execute function public.skip_cancelled_event_metrics();
create trigger skip_cancelled_event_clicks before insert on public.event_clicks
for each row execute function public.skip_cancelled_event_metrics();

-- Replace the projection transactionally to extend its return type.
drop function public.organizer_dashboard(integer, uuid);
create function public.organizer_dashboard(page_offset integer default 0, target_event uuid default null)
returns table (
  id uuid, title text, starts_at timestamptz, time_zone text,
  views bigint, clicks bigint, declared_count integer, opens_on date, report_open boolean,
  cancelled_at timestamptz, can_cancel boolean
)
language sql stable security definer set search_path = '' as $$
  with owned_events as materialized (
    select e.id, e.title, e.starts_at, e.time_zone, e.local_date, e.cancelled_at
    from public.events e
    join public.organizers o on o.id = e.organizer_id
    where o.user_id = (select auth.uid())
      and (target_event is null or e.id = target_event)
    order by e.starts_at desc, e.id desc
    limit 21 offset greatest(0, least(page_offset, 1000000))
  )
  select e.id, e.title, e.starts_at, e.time_zone,
    (select count(*) from public.event_views v where v.event_id = e.id),
    (select count(*) from public.event_clicks c where c.event_id = e.id),
    r.declared_count, e.local_date + 1,
    e.cancelled_at is null and (r.event_id is not null or (now() at time zone e.time_zone)::date > e.local_date),
    e.cancelled_at, e.cancelled_at is null and e.starts_at > now() and r.event_id is null
  from owned_events e
  left join public.registration_reports r on r.event_id = e.id and r.reported_by = (select auth.uid())
  order by e.starts_at desc, e.id desc
$$;
revoke all on function public.organizer_dashboard(integer, uuid) from public, anon, authenticated;
grant execute on function public.organizer_dashboard(integer, uuid) to authenticated;
