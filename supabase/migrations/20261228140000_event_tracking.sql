create unique index event_views_render_idx on public.event_views (event_id, visitor_hash);
create unique index event_clicks_render_idx on public.event_clicks (event_id, visitor_hash);

create function public.record_event_metrics(metric_kind text, samples jsonb)
returns table (event_id uuid, src text)
language plpgsql
set search_path = ''
as $$
declare
  sample record;
  cutoff timestamptz;
  event_limit integer := 120;
begin
  if metric_kind not in ('view', 'click') or metric_kind is null
    or pg_catalog.jsonb_typeof(samples) is distinct from 'array' then
    return;
  end if;
  if pg_catalog.jsonb_array_length(samples) > 24 then
    return;
  end if;

  -- Acquire locks in event order so concurrent view batches cannot deadlock.
  for sample in
    select item.* from pg_catalog.jsonb_to_recordset(samples)
      as item(event_id uuid, visitor_hash text, src text)
    order by item.event_id
  loop
    if sample.event_id is null or sample.visitor_hash is null
      or sample.visitor_hash !~ '^[0-9a-f]{64}$' or sample.src is null
      or sample.src not in ('catalog', 'direct') then
      continue;
    end if;
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(sample.event_id::text, 17404)
    );
    if not exists (
      select 1 from public.events e
      where e.id = sample.event_id and e.starts_at > pg_catalog.clock_timestamp()
    ) then
      continue;
    end if;

    cutoff := pg_catalog.clock_timestamp() - interval '1 minute';
    if metric_kind = 'view' then
      if (select count(*) from public.event_views v
          where v.event_id = sample.event_id and v.viewed_at > cutoff) < event_limit then
        return query insert into public.event_views as v (event_id, visitor_hash, src)
        values (sample.event_id, sample.visitor_hash, sample.src)
        on conflict do nothing returning v.event_id, v.src;
      end if;
    else
      if (select count(*) from public.event_clicks c
          where c.event_id = sample.event_id and c.clicked_at > cutoff) < event_limit then
        return query insert into public.event_clicks as c (event_id, visitor_hash, src)
        values (sample.event_id, sample.visitor_hash, sample.src)
        on conflict do nothing returning c.event_id, c.src;
      end if;
    end if;
  end loop;
end;
$$;

revoke all on function public.record_event_metrics(text, jsonb) from public, anon, authenticated;
grant execute on function public.record_event_metrics(text, jsonb) to service_role;
