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
    (now() at time zone e.time_zone)::date > e.local_date
  from owned_events e
  left join public.registration_reports r on r.event_id = e.id and r.reported_by = (select auth.uid())
  order by e.starts_at desc, e.id desc
$$;

revoke all on function public.organizer_dashboard(integer, uuid) from public, anon, authenticated;
grant execute on function public.organizer_dashboard(integer, uuid) to authenticated;

create or replace function public.save_registration_report(target_event uuid, report_count integer, report_note text)
returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.registration_reports (event_id, declared_count, note)
  values (target_event, report_count, report_note)
  on conflict (event_id) do nothing;
  if found then
    return true;
  end if;

  update public.registration_reports r
  set declared_count = report_count, note = report_note
  where r.event_id = target_event;
  if not found then
    raise exception using errcode = '42501', message = 'report_unavailable';
  end if;
  return false;
end;
$$;

revoke all on function public.save_registration_report(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.save_registration_report(uuid, integer, text) to authenticated;

alter table public.events add column if not exists is_second_publication boolean not null default false;

create or replace function public.enforce_manual_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.source <> 'manual' then
    return new;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(new.organizer_id::text, 17403)
  );
  if (select count(*) from public.events
      where organizer_id = new.organizer_id
        and created_at > clock_timestamp() - interval '1 hour') > 5 then
    raise exception using errcode = 'P0001', message = 'publication_rate_limit';
  end if;

  return new;
end;
$$;

-- A BEFORE trigger sees the earlier rows of a multi-row insert and can stamp the
-- milestone on the row it belongs to. An ignored conflict persists no marker.
create or replace function public.mark_second_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.is_second_publication := false;
  if new.source = 'manual' then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.organizer_id::text, 17403)
    );
    new.is_second_publication := (
      select count(*) = 1 from (
        select 1 from public.events where organizer_id = new.organizer_id and source = 'manual' limit 2
      ) as publications
    );
  end if;
  return new;
end;
$$;

revoke all on function public.mark_second_publication() from public, anon, authenticated;
drop trigger if exists mark_second_publication on public.events;
create trigger mark_second_publication before insert on public.events
for each row execute function public.mark_second_publication();
