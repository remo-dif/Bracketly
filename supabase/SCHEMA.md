# Database schema

| Table | Purpose and constraints |
| --- | --- |
| `users` | Application profile keyed by the Supabase Auth user ID. Stores display name, optional avatar URL and locale. |
| `games` | Game registry with a stable unique slug, active flag and sort order. Starter entries live in `seed.sql`. |
| `organizers` | One organizer profile per user. Ownership derives from the authenticated user ID. |
| `events` | Required organizer and game, positive capacity, bounded text and an HTTPS URL check. Stores the event instant and timezone separately. Manual is the default source. Imported IDs are reserved for later use and constrained by source. |
| `event_views`, `event_clicks` | Event-scoped timestamps, source tags and 64-character hexadecimal visitor hashes. These tables contain no raw IP or user agent columns. |
| `registration_reports` | One organizer-reported count per event, with a nonnegative count and optional bounded note. |

Indexes support upcoming events by date and optional game, country or format filters, organizer lookups and event-level analytics queries. Event country codes are stored as two uppercase letters. Application validation must check country membership, parse HTTPS destinations and render user content as plain text.

## Visibility and report timing

The public catalog can read upcoming events until their start instant. Owners can still read their own past events. Reports can be submitted or corrected from the day after the scheduled date in the organizer-selected timezone. This is the agreed completion rule for the MVP.

The catalog date filter uses the indexed generated `events.local_date` column. A retired game remains readable while it has an upcoming event, preserving the label and filter option for that event. Publication still requires an active game.

`organizer_dashboard` checks the caller's Auth ID before selecting a bounded page of owned events. It uses definer privileges solely to return aggregate view and click counts while leaving the raw tables private. `save_registration_report` uses invoker privileges and the existing RLS policies for both first submission and correction. The per-event unique constraint keeps concurrent submissions to a single report.

## Authorization and deletion

Anonymous users can read active games and upcoming events. Authenticated users can access their own profiles and events and report on eligible events they own. Column grants keep ownership, sources and timestamps out of client-controlled updates. The raw analytics tables grant access to the trusted server role. Keep privileged credentials server-side and use the authenticated user's database context for organizer operations governed by RLS.

Deleting an Auth account through a trusted server operation cascades to its profile, organizer, events, analytics and reports. The account deletion UI and the workflow for any external analytics data belong to later steps.

## Privacy decisions before launch

The schema does not compute visitor hashes or collect analytics. Before enabling collection, confirm input data, retention, third-party analytics settings and deletion procedures. The presence of the future `startgg` source does not authorize importing data. Confirm platform terms before adding any import.
## Event lifecycle integrity

Migration `20270101120000_event_lifecycle_integrity.sql` installs the schedule
guard before updates to `starts_at` or `time_zone`. The trigger compares
timestamps as instants and uses the database clock at execution. It permits
exactly unchanged schedule values and locks changed schedules on started or
reported events. A separate trigger locks the owning event row before an
initial report and checks the local calendar day against the row it locked.
Both operations serialize on the event row. Report corrections update only
the report row. The trigger functions need definer privileges to inspect report
existence and lock the event without granting those privileges to API roles.
Direct execution by API roles is revoked.

The report RPC retains its invoker privileges and checks RLS. It attempts an
authorized correction before an insert. The insert policy still applies the
next-local-day rule. The dashboard returns `report_open` for existing reports,
including zero, regardless of the stored schedule. No rows, dates or
measurements are rewritten. Legacy future events with reports can be corrected
and cannot be rescheduled. Their existing public visibility is governed by the
unchanged catalog policy. Deciding how to resolve their public visibility
requires an explicit product decision and a reliable original schedule.

Authorized administrators can identify legacy candidates with this read-only
query. The result indicates inconsistent records only, without inferring their
original dates.

```sql
select e.id, e.starts_at, e.time_zone, r.created_at as reported_at
from public.events e
join public.registration_reports r on r.event_id = e.id
where e.starts_at > now();
```

Apply the forward migration before releasing the updated editor. Existing
RPC signatures and grants are preserved. Installing triggers and changing
the report policy takes DDL locks, so apply during a quiet write window.
Write-time locking is limited to the target event on initial report creation.
To verify, apply migrations to an isolated local stack, run
`npx --no-install supabase test db` against that stack, and run
`node scripts/check-event-lifecycle-concurrency.mts <disposable-local-port>`.
The concurrency check observes the actual event row lock before releasing the
report transaction, then verifies persisted state. To roll back, use a new
forward migration to restore the previous policy and RPC definitions and remove
the two triggers and trigger functions. Rolling back reintroduces the original
lifecycle defects and requires no data restoration.

## Event cancellation

Apply `20270102120000_event_cancellation.sql` before deploying the cancellation
interface. The nullable `events.cancelled_at` column is the canonical state.
The migration has no backfill. Existing event identities, reports, ownership and
metrics remain intact.

The authenticated `cancel_event` RPC validates ownership and locks the event
row before checking the database clock and report existence. Its definer rights
allow exactly this transition without granting API clients write privileges on
the cancellation column. Unauthorized IDs return the same unavailable result
as missing IDs. Repeated owner requests return the existing outcome without
changing the timestamp. RLS excludes cancelled events from public reads and
owner edits. Initial report triggers use the same event row lock. Existing
report correction rules remain intact.

Metric inserts take the existing ordered tracking advisory locks first, then
the event row lock in the insert trigger. Metrics ordered before cancellation
are retained. Metrics ordered after cancellation are skipped before insertion.
Cancellation never takes the tracking advisory lock, so the two paths do not
acquire those locks in reverse order. A redirect that resolved before a
cancellation committed can still reach the external site.

The public `cancelled_event_notice` RPC returns only the event ID, title and
original schedule. Anonymous table reads still exclude the event. Authorization
and response contracts for the existing tracking and report RPCs are retained.
The dashboard RPC now also returns cancellation state and eligibility, using the
same ownership scope, page size and ordering. The catalog games cache keeps its
existing policy.

To roll back the application, deploy the previous UI with the migration still
applied. Retaining the database protections preserves issued cancellations.
Reversing the schema after cancellations exist requires a product decision on
those records, because removing the cancellation state would reopen events.

## Event duplication

Duplication has no schema changes or extra RPCs. The organizer-only source read
projects only reusable form fields and filters by the authenticated organizer.
It can read an owned cancelled or historical row using existing owner RLS.
The publication action checks ownership of both the source and any completed
candidate in one query scoped to that same organizer. The new event is written
through the existing manual publication adapter with its server-generated UUID.
The primary key and conflict-ignore insert serialize same-ID writes.
Post-insert reconciliation returns only an owned event and handles a committed
result even when a replay hits an existing publication guard.

The database creates fresh row timestamps and a manual source. It calculates
publication milestones as for ordinary events. The selected game can be reused.
Registration reports and analytics stay with their original event ID. Source edits and cancellation
continue to operate on the original ID. The duplication form is an application
snapshot and does not store a parent-child relationship.

### Versioned registration reports

Existing reports start at version 1. The owner-only `read_registration_report` RPC returns the count, note, version, and event capacity without loading dashboard traffic totals. The save RPC accepts the expected version, with null meaning the organizer expects to create the first report. It checks identity and ownership and serializes writes on the event row. Identical counts and normalized notes reconcile as unchanged, including retries after a lost response. A stale write with different data returns the confirmed report for review. A successful correction increments the version and preserves the original creation timestamp.

Authenticated clients save through the versioned RPC. Direct table writes and the old unversioned save RPC are disabled. The first report still opens on the following calendar day in the event time zone. A count of zero is a saved report. Counts above capacity are valid and show a warning in the editor. Corrections and unchanged retries do not emit a new report-created analytics event.
