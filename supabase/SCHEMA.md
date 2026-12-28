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
