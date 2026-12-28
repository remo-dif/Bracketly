-- The caller supplies an idempotency ID. Ownership is still checked by RLS.
grant insert (id) on public.events to authenticated;

create index events_publication_window_idx on public.events (organizer_id, created_at);

create function public.enforce_manual_publication() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.source <> 'manual' then
    return new;
  end if;

  -- Serialize successful inserts for this organizer across application instances.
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

revoke all on function public.enforce_manual_publication() from public, anon, authenticated;

-- An ignored ON CONFLICT replay does not run an AFTER INSERT trigger.
create trigger enforce_manual_publication after insert on public.events
for each row execute function public.enforce_manual_publication();

create function public.require_active_event_game() returns trigger
language plpgsql set search_path = '' as $$
begin
  if TG_OP = 'UPDATE' then
    if old.game_id = new.game_id then
      return new;
    end if;
  end if;

  if not exists (select 1 from public.games where id = new.game_id and is_active) then
    raise exception using errcode = 'P0001', message = 'inactive_event_game';
  end if;
  return new;
end;
$$;

create trigger require_active_event_game before insert or update of game_id on public.events
for each row execute function public.require_active_event_game();
