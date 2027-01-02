alter table public.registration_reports add column version bigint not null default 1 check (version > 0);

revoke insert, update, delete on public.registration_reports from public, anon, authenticated;
revoke insert (event_id, declared_count, note), update (declared_count, note)
  on public.registration_reports from authenticated;

drop function public.save_registration_report(uuid, integer, text);

create function public.save_registration_report(
  target_event uuid, report_count integer, report_note text, expected_version bigint
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  requester uuid := auth.uid();
  event_row public.events%rowtype;
  saved public.registration_reports%rowtype;
  normalized_note text;
  outcome text;
begin
  if requester is null then
    raise exception using errcode = '42501', message = 'report_unavailable';
  end if;
  select e.* into event_row
  from public.events e join public.organizers o on o.id = e.organizer_id
  where e.id = target_event and o.user_id = requester
  for no key update of e;
  if not found or event_row.cancelled_at is not null then
    raise exception using errcode = '42501', message = 'report_unavailable';
  end if;

  if report_count is null or report_count < 0 or char_length(report_note) > 500 or expected_version <= 0 then
    raise exception using errcode = '22023', message = 'report_invalid';
  end if;
  normalized_note := nullif(btrim(translate(report_note, '<>', ''), E' \t\n\r'), '');

  select r.* into saved from public.registration_reports r where r.event_id = target_event;
  if not found then
    if expected_version is not null
      or (clock_timestamp() at time zone event_row.time_zone)::date <= event_row.local_date then
      raise exception using errcode = '42501', message = 'report_unavailable';
    end if;
    insert into public.registration_reports (event_id, reported_by, declared_count, note)
    values (target_event, requester, report_count, normalized_note) returning * into saved;
    outcome := 'created';
  elsif saved.reported_by <> requester then
    raise exception using errcode = '42501', message = 'report_unavailable';
  elsif saved.declared_count = report_count and saved.note is not distinct from normalized_note then
    outcome := 'unchanged';
  elsif saved.version is distinct from expected_version then
    outcome := 'conflict';
  else
    update public.registration_reports r
    set declared_count = report_count, note = normalized_note, version = r.version + 1
    where r.id = saved.id and r.version = expected_version returning * into saved;
    outcome := 'updated';
  end if;

  return jsonb_build_object('status', outcome, 'count', saved.declared_count, 'note', saved.note,
    'version', saved.version, 'capacity', event_row.capacity);
end;
$$;
revoke all on function public.save_registration_report(uuid, integer, text, bigint) from public, anon, authenticated;
grant execute on function public.save_registration_report(uuid, integer, text, bigint) to authenticated;

create function public.read_registration_report(target_event uuid)
returns table (
  title text, time_zone text, opens_on date, report_open boolean, capacity integer,
  declared_count integer, note text, version bigint
)
language sql stable security definer set search_path = '' as $$
  select e.title, e.time_zone, e.local_date + 1,
    r.event_id is not null or (now() at time zone e.time_zone)::date > e.local_date,
    e.capacity, r.declared_count, r.note, r.version
  from public.events e
  join public.organizers o on o.id = e.organizer_id
  left join public.registration_reports r on r.event_id = e.id and r.reported_by = o.user_id
  where e.id = target_event and e.cancelled_at is null and o.user_id = (select auth.uid())
$$;
revoke all on function public.read_registration_report(uuid) from public, anon, authenticated;
grant execute on function public.read_registration_report(uuid) to authenticated;
