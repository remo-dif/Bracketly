# Account deletion data audit

Reviewed against the application tree deployed from `dev` at `3601287`. This was a local fixture audit. No application behavior changed.

## Database cascade

All eight repository migrations ran in an in-memory PostgreSQL instance using PGlite. The fixture supplied an `auth.users` table, an `auth.uid()` function, and the database roles required by the migrations. Two synthetic organizers shared one game. Organizer A had two events, two views, three clicks, and a report with an explicit zero. Organizer B had one event, one view, one click, and one report.

The fixture deleted A's row from `auth.users` as a privileged database operation. The resulting row counts were:

| Table | Before | After |
| --- | ---: | ---: |
| `auth.users` | 2 | 1 |
| `public.users` | 2 | 1 |
| `public.organizers` | 2 | 1 |
| `public.events` | 3 | 1 |
| `public.event_views` | 3 | 1 |
| `public.event_clicks` | 4 | 1 |
| `public.registration_reports` | 2 | 1 |
| `public.games` | 1 | 1 |

Every surviving row was compared field by field with its pre-deletion value. B's account, profile, organizer record, event, metrics, and report were unchanged. The shared game was also unchanged. This check covers the application database cascade. The Auth Admin API, session revocation, OAuth credentials, and provider-side deletion were outside the fixture.

## Analytics sent to PostHog

The audit invoked the existing server adapter with the four event types below and intercepted its outgoing batch in memory. All four records remained in the capture after the database deletion. No request reached PostHog.

| Event | Application properties |
| --- | --- |
| `event_viewed` | `event_id`, `src` |
| `registration_link_clicked` | `event_id`, `src` |
| `registration_report_submitted` | `event_id`, `declared_count` |
| `second_event_published` | `event_id` |

The adapter adds a fresh random `distinct_id` for each record, sets `$process_person_profile` to false, and sets `$geoip_disable` to true. The fixture confirmed that the batch omits account IDs, organizer IDs, Discord details, visitor hashes, and report notes. The event UUID remains a correlation key across these records. The database cascade does not issue a PostHog deletion request. Treat already-delivered records as separately retained until project retention and any external deletion procedure are verified. The hosted PostHog configuration and effective retention were outside this audit.

## Open decisions

Before exposing account deletion, decide how to communicate that owned public event pages, traffic metrics, and registration reports will disappear together. Define who handles analytics retention and external deletion, and whether event UUIDs need to be recorded before the database cascade for that procedure. Validate the Auth Admin API and sign-out flow against a disposable Supabase Auth instance in the implementation step.
