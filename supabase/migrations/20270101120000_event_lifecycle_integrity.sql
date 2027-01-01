create function public.enforce_event_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  checked_at timestamptz;
begin
  if new.starts_at is not distinct from old.starts_at and new.time_zone is not distinct from old.time_zone then
    return new;
  end if;

  checked_at := clock_timestamp();
  if exists (select 1 from public.registration_reports r where r.event_id = old.id) then
    raise exception using errcode = 'P0001', message = 'event_schedule_reported';
  end if;
  if old.starts_at <= checked_at then
    raise exception using errcode = 'P0001', message = 'event_schedule_started';
  end if;
  if new.starts_at <= checked_at then
    raise exception using errcode = 'P0001', message = 'event_schedule_future';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_event_schedule() from public, anon, authenticated;
create trigger enforce_event_schedule before update of starts_at, time_zone on public.events
for each row execute function public.enforce_event_schedule();

-- Serialize initial reports with schedule edits on the event row. Check the
-- schedule read after taking the lock, including after a concurrent reschedule.
create function public.enforce_initial_report_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  scheduled public.events%rowtype;
  requester uuid := auth.uid();
begin
  select e.* into scheduled
  from public.events e join public.organizers o on o.id = e.organizer_id
  where e.id = new.event_id and (requester is null or o.user_id = requester)
  for no key update of e;
  if not found or (clock_timestamp() at time zone scheduled.time_zone)::date <= scheduled.local_date then
    raise exception using errcode = '42501', message = 'report_unavailable';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_initial_report_schedule() from public, anon, authenticated;
create trigger enforce_initial_report_schedule before insert on public.registration_reports
for each row execute function public.enforce_initial_report_schedule();

alter policy reports_update_own_past_event on public.registration_reports
  using (reported_by = (select auth.uid()) and exists (
    select 1 from public.events e join public.organizers o on o.id = e.organizer_id
    where e.id = event_id and o.user_id = (select auth.uid())
  ));
alter policy reports_update_own_past_event on public.registration_reports rename to reports_update_own;

create or replace function public.save_registration_report(target_event uuid, report_count integer, report_note text)
returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  -- Correct existing reports without attempting an insert subject to the initial deadline.
  update public.registration_reports r
  set declared_count = report_count, note = report_note
  where r.event_id = target_event;
  if found then
    return false;
  end if;

  insert into public.registration_reports (event_id, declared_count, note)
  values (target_event, report_count, report_note)
  on conflict (event_id) do nothing;
  if found then
    return true;
  end if;

  -- A second request may have inserted before this transaction acquired the event lock.
  update public.registration_reports r
  set declared_count = report_count, note = report_note
  where r.event_id = target_event;
  if not found then
    raise exception using errcode = '42501', message = 'report_unavailable';
  end if;
  return false;
end;
$$;

create or replace function public.organizer_dashboard(page_offset integer default 0, target_event uuid default null)
returns table (
  id uuid, title text, starts_at timestamptz, time_zone text,
  views bigint, clicks bigint, declared_count integer, opens_on date, report_open boolean
)
language sql stable security definer set search_path = '' as $$
  with owned_events as materialized (
    select e.id, e.title, e.starts_at, e.time_zone, e.local_date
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
    r.event_id is not null or (now() at time zone e.time_zone)::date > e.local_date
  from owned_events e
  left join public.registration_reports r on r.event_id = e.id and r.reported_by = (select auth.uid())
  order by e.starts_at desc, e.id desc
$$;
