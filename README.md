# Bracketly

Bracketly helps players discover fighting game tournaments and helps organizers measure registrations attributed to Bracketly. The app includes a public Italian tournament catalog and an organizer workspace.

## Requirements

- Node.js 24 and npm
- Docker or a compatible running container engine for local Supabase

## Local setup

1. Run `npm ci`.
2. Copy `.env.example` to `.env.local` (PowerShell: `Copy-Item .env.example .env.local`).
3. Run `npx supabase start`. The first run downloads container images. Use `npx supabase status` to see the local database and Studio addresses.
4. Run `npm run db:check` to execute a read-only query through Drizzle. Keep database credentials server-side. The example credentials are for the local stack.
5. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Run `npx supabase stop` when done with the local database.

The catalog requires the Supabase URL and publishable key in `.env.local`; see the Discord setup below for where to find them. It uses public database policies and works without a visitor session. See the [Supabase CLI guide](https://supabase.com/docs/guides/local-development) for container requirements.

## Database schema and RLS

On an already running local stack, apply pending migrations and load the starter games:

```sh
npx supabase migration up
npm run db:seed
npm run db:check
npx supabase test db
```

These commands target the local stack. A fresh local Supabase initialization also loads the starter games from `supabase/seed.sql`. Run `npm run db:seed` at any time after applying migrations. The seed inserts missing games by slug and preserves existing rows, including games explicitly marked inactive. The pgTAP suite uses fixture rows inside a rolled-back transaction. See the [database design notes](supabase/SCHEMA.md) and [Supabase database testing guide](https://supabase.com/docs/guides/database/testing).

Hosted migrations and starter data are separate. If the event editor has no game options on a freshly migrated hosted database, explicitly run `npx supabase db query --remote=<project-ref> --file supabase/seed.sql` against the intended project. Compare the project reference with the host in `SUPABASE_URL` first. The seed contains only the starter game catalog.

### Local organizer demos

Start the default local Supabase stack, apply pending migrations, and run `npm run db:seed`. Point the app at local Supabase. Sign in once with a local organizer account, then copy that organizer's `id` from `public.organizers` in local Studio.

```sh
npm run db:seed:demo -- <local-organizer-id>
npm run db:test:demo
```

The demo commands connect only to the default local Postgres endpoint at `127.0.0.1:54322`. They ignore `DATABASE_URL`, `SUPABASE_URL` and linked project settings. On first insert, the seed schedules three fixtures relative to the current date in `Europe/Rome`. Re-running it preserves existing schedules. In `/organizer`, check the future event whose report is still closed, the past event with two views and one click but no report, and the past event with an explicit zero declaration. The upcoming fixture is visible in the local catalog until it starts and points to an example URL.

Rerunning the seed updates the same three demo events and restores their initial report states. Any report entered on these demo events is reset. Other events are unaffected. The verification command uses a temporary organizer inside a transaction, runs the seed twice and rolls back its fixtures after checking owner and guest visibility.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start the production build on port 3100 and a deterministic catalog fixture API on port 3101. They verify the public catalog at a narrow viewport with JavaScript disabled, including combined filters, reset, pagination and browser history.

### Continuous integration

The [Bracketly CI workflow](.github/workflows/ci.yml) runs on pushes to `dev`
and pull requests targeting `dev` or `main`. On GitHub, open **Actions →
Bracketly CI** or the pull request's **Checks** tab to see three jobs:

- **validation** runs ESLint, TypeScript checks and unit tests on Node.js 24.
- **browser** builds Next.js, installs Chromium, and runs Storybook component
  and accessibility tests before Playwright runs with three workers.
  The Playwright configuration starts the app and its synthetic API fixture on
  loopback. Download the `playwright-report` artifact for results and diagnostics.
  The optional performance benchmark remains opt-in.
- **database** starts the runner's local Postgres using the lockfile's Supabase
  CLI, applies migrations and runs the pgTAP suite.

To reproduce the checks locally, run `npm ci` and the verification commands
above. For the database job, start Docker and run:

```sh
npx --no-install supabase db start
npx --no-install supabase test db
```

CI uses synthetic data and local services. It requires no hosted Supabase,
Discord, PostHog or Vercel credentials. Vercel deployments are handled separately.

## Discord sign-in

1. In the Discord Developer Portal, create an application. Under **OAuth2**, add the Supabase callback URL. For the default local stack use `http://127.0.0.1:54321/auth/v1/callback`. For hosted Supabase use the exact callback shown in its Discord provider settings.
2. For local Supabase, set `SUPABASE_AUTH_EXTERNAL_DISCORD_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_DISCORD_SECRET` in the shell that starts Supabase. Set `auth.external.discord.enabled` to `true` in `supabase/config.jsonc` locally and restart the stack with `npx supabase stop` followed by `npx supabase start`. Keep credentials out of Git. For hosted Supabase, configure the provider in the dashboard and allow the exact Bracketly URL ending in `/auth/callback` under Auth URL Configuration.
3. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `APP_ORIGIN` to `.env.local` using the example. Obtain the local key from `npx supabase status`. Use a publishable key here. The app writes profiles through the signed-in session and RLS.
4. Run `npm run dev` and open [127.0.0.1:3000/login](http://127.0.0.1:3000/login). Use the same host as `APP_ORIGIN` throughout the flow so the PKCE cookie is available when Discord returns.

To keep hosted and local settings separate, override the app's Supabase URL, local publishable key and app origin in the ignored `.env.development.local` file. Next.js uses these values for `npm run dev` ahead of `.env.local`. For the local Supabase CLI, you can leave the tracked configuration unchanged and set the following values in the ignored root `.env` file before restarting the local stack:

```dotenv
SUPABASE_AUTH_EXTERNAL_DISCORD_ENABLED=true
SUPABASE_AUTH_EXTERNAL_DISCORD_CLIENT_ID=<Discord application ID>
SUPABASE_AUTH_EXTERNAL_DISCORD_SECRET=<Discord OAuth2 client secret>
```

In the Discord Developer Portal, add `http://127.0.0.1:54321/auth/v1/callback` under **OAuth2 → Redirects**. Keep the existing hosted callback if that application is also used for hosted sign-in. These steps require no changes to the hosted Supabase project.

To verify manually, open `/organizer` in a private window and check that it redirects to `/login`. Sign in with Discord, confirm that you land on `/organizer`, and reload the page to verify the session persists. Sign out and confirm that revisiting `/organizer` returns to the login page. Repeat sign-in and check in local Supabase Studio that the account still has a single row in each of `public.users` and `public.organizers`. Canceling Discord authorization should return to a retry message.

Open `/login` and `/en/login` in two tabs on the same origin. Sign in from the Italian tab and check that the English tab opens `/en/organizer`. Sign out from the Italian dashboard and check that the English tab returns to `/en/login` automatically. Bracketly broadcasts successful login and logout events through `BroadcastChannel`. The session is validated on the server using HttpOnly cookies. Browsers without BroadcastChannel pick up session changes on the next server navigation.

The authentication redirect carries a random identifier. The browser exchanges it for a notification only if it matches a short-lived HttpOnly cookie issued after successful sign-in or sign-out. The exchange clears the cookie, and supported browsers serialize concurrent exchanges across tabs. The URL marker is removed from browser history. No session credentials are included in the notification. The login page checks for a valid session on ordinary visits and at `/login?status=failed` or `/en/login?status=failed`. Signed-in users are redirected to the organizer dashboard in the same locale. Guests still see the localized Discord retry message. The separate organizer recovery page remains available. Run `npm run build` and then `npm run test:e2e -- e2e/auth.spec.ts` to verify these cases with local fixtures.

The public navigation links to the localized organizer area. An active session opens the dashboard directly, and the protected route redirects guests to the localized sign-in page. The catalog and tournament details can render this link without a session lookup.

To exercise both tabs with the local OAuth and data fixtures, run `npm run build` followed by `npm run test:e2e -- e2e/auth-tabs.spec.ts`.

The browser suite covers guest access, callback rejection and the fixed failure destination without provider credentials. A live Discord account and OAuth configuration are required to verify consent, session creation and sign-out end to end. The app copies a bounded display name into its own tables. Review the data Supabase Auth receives from Discord and Discord's terms before launching. See [Supabase's Discord setup guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-discord).

The login uses a compact two-column layout, local fonts, and the decorative VS poster from Figma Make. The poster and its caption occupy separate rows. A container query switches to a single panel on mobile, where the full-width Discord button and recovery message take priority. CSS Modules and BEM scope the layout to the login page.

After `npm run build`, run `npm run test:e2e -- e2e/auth.spec.ts e2e/auth-tabs.spec.ts e2e/catalog-language.spec.ts` with local fixtures. The tests cover the interrupted login and return-to-catalog link at 360 CSS pixels, artwork placement and OAuth request parameters at 1440 CSS pixels, and session recovery in Italian and English. To check layout stability during font loading, run `npm run test:e2e -- e2e/mobile-cls.spec.ts --grep login --workers=1`. Set `MOBILE_CLS_BENCHMARK=1` for seven fresh contexts per locale and width.

In local Chromium 161.0.8219.4 at 360 CSS pixels, median login CLS changed from 0.0028 to 0.0015 in Italian and from 0.0027 to 0.0017 in English against base revision `251a16b`. Measurements at 320 and 390 CSS pixels also showed no regression. The Discord button moved 0 CSS pixels in every font-swap sample.

## Decisions

- Use the App Router and Server Components by default. Keep Italian, English and French message keys aligned. Italian is the initial locale.
- Use Tailwind with project-owned semantic tokens compatible with shadcn conventions. Add UI primitives when a feature needs them. Target current Chrome, Edge, Firefox and Safari using Baseline Widely Available web features as a default.
- Keep SQL migrations as the source of truth for the database, including RLS. Review how each database connection enforces user identity before writing application queries. An administrative connection can bypass RLS.
- Capture event date, local time and organizer-selected IANA timezone when publishing. Preserve the timezone alongside the resolved instant.
- Before launch, resolve the project's 18+ terms, analytics privacy and retention decisions, Discord terms and any future start.gg import permissions.

## Manual event publishing

Apply pending local migrations with `npx supabase migration up`, then run `npm run db:seed` if needed. Start the app and sign in with Discord.

1. In the organizer area, choose **Nuovo evento**. Enter a future date and time in the selected timezone, choose a game, country and format, and fill in the remaining fields with an HTTPS registration link.
2. Select **Pubblica evento** and confirm the success message and the new entry under **I tuoi eventi**.
3. Open the event from the list. Confirm that the form displays the original local date, time and timezone. Edit the title, select **Salva modifiche**, and check that the list shows the new title.
4. On a narrow viewport, tab through the form and confirm that focus is visible. Try an HTTP link and a nonexistent daylight-saving time such as `2027-03-28T02:30` in `Europe/Rome`. Confirm that the error is shown and the remaining inputs are preserved.

Organizers can publish up to five events in a rolling hour. Postgres enforces the limit across app instances. Each create form has an idempotency ID so a replay cannot create another row. The database test suite covers the limit, replay and inactive games. The app uses the authenticated organizer context for all event reads and writes. The form uses a scoped CSS Module and project-wide color tokens. Time validation runs on the server and rejects skipped or repeated local times at daylight-saving transitions.

Run `npm test` for the event validation tests and `npx supabase test db` for database policies, replay and rate-limit tests. Run `npm run build` followed by `npm run test:e2e` to check the guest route guard against the production build.

## Public catalog

1. Apply pending migrations with `npx supabase migration up` and start the app. Make sure Supabase has at least one upcoming event and that its API URL and publishable key are configured.
2. Open `/` in a private window. Apply a game, country, format and date, then open the resulting URL in another tab. The date is the calendar date in each event's own timezone.
3. Check the active-filter links below the form. Remove one with the keyboard and confirm the other filters remain in the URL. Removing a filter returns to page one. Use Back and Forward to check that the URL and results follow browser history. Try a combination with no matches and reset the filters. With more than 24 matching events, check that the page links preserve the active filters.

The page reads a bounded result set using the anonymous Supabase role. Filter parsing and pagination rules are independent of Next.js and the Supabase adapter. The page renders the mobile-first UI with a CSS Module and a native GET form.

The catalog layout is scoped to its CSS Module and uses the shared arcade palette and locally served Inter, Barlow Condensed and IBM Plex Mono. At 360 px, review the single-column cards and verify that the filter links wrap without horizontal scrolling. At desktop width, check the two-column layout. Each compact card shows the game, date, time zone, country and format, with a **Tournament details** action. Capacity and the description are available on the detail page. The **Register** action there uses the existing tracked redirect.

The Figma-inspired hero is followed by the filter bar and a separate results heading. The filter fields and actions share one row at desktop widths. The native **Apply filters** button submits a GET request and works without JavaScript. The results count reflects the server-rendered cards and is labeled as a page count when results are paginated. To verify the headings, count, filter navigation and tracked registration at 360 px, run `npm run build` followed by `npm run test:e2e -- e2e/home.spec.ts e2e/catalog-language.spec.ts e2e/public-event.spec.ts e2e/tracking.spec.ts`.

The public tournament detail places registration and sharing beside the event title and schedule, with tournament facts in a separate panel. The share field appears when clipboard access fails. The organizer edit page shows the current event title above a prefilled form, with a single save action. Both pages use CSS Modules and support Italian and English. At 360 px, follow the catalog action, verify the tracked registration and copy fallback, then open an owned event and check that its fields fit the viewport and that validation preserves the draft. To repeat the catalog, detail and tracking checks with local fixtures, run `npm run build` followed by `npm run test:e2e -- e2e/catalog-language.spec.ts e2e/public-event.spec.ts e2e/tracking.spec.ts`.

### Public event links

Select an upcoming event's title to open its public page at `/events/[eventId]`. The page uses the anonymous database role, so missing and expired events are unavailable to visitors. Check the game, local start time and timezone, country, format, declared capacity and description. Use **Copia link** to copy the stable page URL. The read-only field provides a manual fallback. The page URL contains no tracking token and can be opened in a private window.

Use **Iscriviti** on the event page to check that the browser goes through `/go/[eventId]` before reaching the configured HTTPS registration destination. When tracking is configured, the event detail view and its registration click use the `direct` source. The catalog continues to use `catalog`. Each render has its own token. Dashboard view counts include both catalog exposures and eligible event-page exposures, so they are not counts of unique visitors.

## Event views and signup clicks

1. Apply the tracking migration to the database selected by `SUPABASE_URL`. Use `npx supabase migration up` for the local stack. For a hosted environment, verify the linked project with `npx supabase db push --remote --dry-run` before applying the pending migration there.
2. Set `SUPABASE_SECRET_KEY` to the server-only secret key for that Supabase project (the legacy service-role key also works). Generate a tracking secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and place it in `TRACKING_SECRET`. Keep both in the server environment and restart Next.js. The browser origin must match `APP_ORIGIN` for view submissions.
3. Open the public catalog with an upcoming event. Scroll until at least half the card is visible, then choose **Iscriviti**. The browser goes through `/go/[eventId]?src=catalog&t=…` and lands on the saved HTTPS registration destination.
4. In Supabase Studio, filter `event_views` and `event_clicks` by the event ID. The writes run after the response, so allow a moment for them to appear. Reopen the exact same signup link within 30 minutes and confirm there is still one click for that render hash. Refreshing the catalog generates a new token.

A view measures exposure of a rendered catalog card on a visible tab. It requires JavaScript. A click measures a visit through a signed registration link and works without JavaScript. Missing, invalid or expired tokens and recognizable browser prefetches are excluded from tracking. Eligible events still redirect if tracking is disabled or fails. Requests can select only the event ID, never the destination URL. Unknown or expired events and unusable signup links return 404.

The database counts at most one view and one click per event-render token and at most 120 accepted rows per event, metric type and rolling minute. These counts describe exposures and outbound clicks. Repeat page renders can be counted separately. They do not measure unique people or completed registrations. The app does not read visitor IP addresses, store user agents or set tracking cookies. Configure hosting logs separately and review retention, copy for the privacy notice and provider terms before enabling production collection.

Optional server-side PostHog forwarding uses `POSTHOG_PROJECT_KEY` and `POSTHOG_REGION=eu` or `us` after privacy review. It sends accepted `event_viewed` and `registration_link_clicked` captures with event ID, source and a fresh random capture ID. Person profiles and GeoIP enrichment are disabled. The database is the source of truth for counts. Live PostHog delivery requires a configured project. See the [PostHog batch capture documentation](https://posthog.com/docs/api/capture).

Run `npm test`, `npx supabase test db`, `npm run build` and `npm run test:e2e` to verify tokens, permissions, rate limits, view submission and redirect behavior using test data.

## Organizer dashboard and registration reports

1. Apply pending migrations to the database selected by `SUPABASE_URL`. For the local stack run `npx supabase migration up`. For a hosted environment, verify the linked project and review pending migrations before deploying.
2. Sign in with Discord, open `/organizer`, and find an event. The dashboard shows catalog views, outbound signup clicks and declared registrations. An empty report is distinct from an explicit zero.
3. Use an owned event whose local calendar date has already passed. Select **Compila report**, enter the number of registrations you attribute to Bracketly and optionally add a note. Save and verify the number on the dashboard. Select **Modifica report** to correct it and confirm the existing note and count are loaded.
4. Open an event scheduled for today or later in its chosen timezone. The dashboard shows the date on which reporting opens. Visiting the report URL directly still shows the opening date and does not offer a form.

Reports open at the start of the next calendar date in the event's IANA timezone. The database enforces ownership and eligibility for both submission and corrections. Notes are private to the organizer and should contain no personal data. Declared registrations are self-reported and independent of the tracked click count.

The report form previews the submitted count immediately and labels it as
saving. A failed save restores the last confirmed count in the summary and
keeps the submitted values editable for retry. A successful save returns to
the dashboard with the server-confirmed count.

The retry test starts with a confirmed count of zero in an isolated local
fixture. It holds the first submission to check the optimistic state, then
returns a temporary write failure. It checks rollback and draft preservation,
restores the fixture, and retries without re-entering the count or note.
After reloading the dashboard and reopening the report, it verifies the saved
count and note.

Run `npm run build` followed by `npm run test:e2e -- e2e/reports.spec.ts`
to verify the report flow with local fixtures.

The duplicate-submission test holds the first write while submitting with a
double-click and Enter. It checks that only one request leaves the form, then
submits the same draft from a second tab that still has the original form.
After reload, it verifies the saved count and note, one report in the fixture,
and one `registration_report_submitted` event across both accepted writes.
The application builds its normal analytics batch, and the Playwright server
redirects it to the local fixture. No requests reach PostHog. The fixture
checks the browser and server action flow. The local pgTAP report suite covers
the database RPC separately.

The report page uses the Figma form-and-summary layout. At 360 px the panels stack, with the summary below the form. From 768 px the summary sits alongside the form in a 300 px column, within a frame capped at 1120 px. In Italian and English, open an unreported event to check the submission view, save an explicit zero, then reopen the same event to check the edit view and its confirmed count. For an event whose report is still locked, the page displays the opening date in the event's time zone.

The dashboard fetches up to 20 events and one lookahead in a single aggregate RPC after organizer authentication. The database bounds the event page before counting indexed metric rows. The RPC returns counts for the signed-in organizer without granting access to raw analytics rows. The UI uses a mobile-first CSS Module and semantic metric labels.

The organizer dashboard uses a compact Figma-inspired VS banner with **Nuovo evento** as its primary action. At desktop width, event identity, metrics and actions align in rows. On narrow screens, the same content stacks without horizontal scrolling. The list header shows how many events and outstanding reports are on the current page. Use that summary to locate reports ready for submission. The figures never imply live seat occupancy or registration availability.

The results summary totals views, outbound registration clicks and declared registrations for events on the current dashboard page. Report coverage shows how many of those events have a declaration. With no reports the summary displays **Nessun report**. An explicit declaration of zero contributes a numeric zero. Imports and historical before/after comparisons are outside this iteration.

With PostHog explicitly enabled, the server sends `registration_report_submitted` on first submission and `second_event_published` on an organizer's second manual publication. Existing milestones are not backfilled. The payload omits report notes and Discord profile data. Delivery is best effort. Review external retention and the treatment of organizer declarations before launch.

Run `npm test` and `npx supabase test db` for validation, account isolation and date-boundary coverage. After `npm run build`, run `npm run test:e2e` for the synthetic organizer flow at 360 px, including a zero-count report and its correction.

The report page and Server Action are Next.js entry points. They own authentication, form presentation, localized feedback and navigation. The submission use case in `src/events/submit-report.mts` validates input and accepts a narrow persistence function. `src/events/supabase-report.ts` maps stored results and writes using the organizer's session. PostgreSQL remains the authority for ownership and opening the report on the next local date. The page still issues the same two parallel data requests after authentication, and a valid submission still uses one write RPC. This refactor requires no schema migration.

## Performance baseline

Run `npm run build` and set `CATALOG_BENCHMARK=1` for `npm run test:e2e -- e2e/catalog-performance.spec.ts`. In PowerShell, set the variable with `$env:CATALOG_BENCHMARK = '1'`.

See the [Vercel Preview runbook](docs/preview.md) for deployment configuration, security headers and the preview smoke test.

The initial catalog baseline used the Step 5 workspace build on Windows, Chromium 161.0.8219.4, a 360 × 800 viewport, seven fresh browser contexts, a warm local application process, synthetic fixture data and no CPU or network throttling. Initial card readiness had a median of 95 ms (range 88–145 ms). Filter submission to visible matching cards had a median of 87 ms (86–92 ms). Observed initial LCP had a median of 52 ms (48–84 ms) and no layout shifts were observed during the initial measurement window. These are local laboratory observations. Production and field measurements remain separate.

## Catalog languages

Italian is the default at `/` and `/events/<event-id>`. English is available at
`/en` and `/en/events/<event-id>`. The language link preserves valid catalog
filters and pagination, or opens the current event in the other language.
Event titles and descriptions stay in the language supplied by the organizer.
Login and organizer routes also support the `/en` prefix. The organizer dashboard and new-event form are available in both languages.

Catalog copy is rendered on the server. The copy-link control receives only
the labels it uses. Registration continues through `/go/<event-id>`.

Run `npm run build` and then
`npm run test:e2e -- e2e/catalog-language.spec.ts e2e/public-event.spec.ts`.
To verify manually, set a country filter, open the IT language picker and select English,
open an event,
check its share link and switch back to Italian.


The language picker stores a first-party preference cookie. A visit to the
bare home URL uses that preference, and explicit English links carry `/en`.
The Discord action saves the current locale before leaving the site. The shared
`/auth/callback` route uses the cookie for the success and error destinations.
Use the same application hostname to start and finish OAuth. API and tracked
registration endpoints retain their existing URLs.

For a live check, open `/en/login`, sign in with Discord, and confirm the callback
lands on `/en/organizer`. Open the new-event form and return to the dashboard,
then sign out and check that the catalog opens at `/en`. Cancel Discord consent
once and confirm that the recovery screen stays at `/en/login`.


The new-event form uses a single column on narrow screens and two columns on
wider screens. Open `/organizer/events/new` for Italian or
`/en/organizer/events/new` for English. In each language, check the form and
country names, enter a past date to check localized validation, then enter a
future date and submit. Confirm that the event appears in the organizer
dashboard and that the success message uses the selected language. Use the
local stack or an approved Preview test database for this check.


### Organizer dashboard languages

Open `/organizer` for Italian or `/en/organizer` for English. The dashboard
localizes navigation, metrics, report availability, feedback, dates and
numbers. Organizer-supplied event titles retain their original wording.
Run `npm run test:e2e -- e2e/reports.spec.ts` after building the app to verify
the dashboard at 360 px with fixture data.


### Interface languages

Italian and English are available across the catalog, public event page,
Discord login, organizer dashboard, event creation and editing, and registration
reports. Form validation, recovery messages and confirmations follow the route
language. Event titles, descriptions and organizer notes retain the text entered
by the organizer. Browser-native date and validation controls follow the
browser’s own language settings.

### Mobile catalog layout check

The header keeps the brand and navigation on separate rows on narrow screens.
The catalog title also uses separate lines to keep its height stable when
webfonts load. The focus test covers the language picker and first filter at
360 px and 1440 px. The layout test checks Italian and English at 320, 360
and 390 px with webfonts blocked and loaded.

Local comparison against commit `3f42d5f` on Windows with Chromium
161.0.8219.4, production builds, the same catalog fixture, and seven fresh
browser contexts at 360 × 800 per build. The median layout-shift sum was
0.2066 at baseline, 0.1387 with the header change, and 0.0046 with the
header and title changes. The final samples ranged from 0.0045 to 0.0046.
The benchmark reports a simplified layout-shift sum from laboratory samples.

Run `npm run build`, then `npm run test:e2e -- e2e/home.spec.ts
e2e/catalog-language.spec.ts`. Use the catalog benchmark described above to
repeat the layout-shift comparison.

### Mobile organizer and event detail layout check

At narrow widths, the organizer heading uses two explicit lines with room for
the display font and its fallback. The public event hero uses system fonts
because organizer-supplied titles can wrap unpredictably when fonts swap.

Build with `npm run build`, then run the Playwright regression with local HTTP
fixtures. To repeat the seven-sample benchmark in PowerShell, run:

```powershell
$env:MOBILE_CLS_BENCHMARK = '1'
npm run test:e2e -- e2e/mobile-cls.spec.ts --workers=1 --reporter=list
Remove-Item Env:MOBILE_CLS_BENCHMARK
```

The test holds webfont responses until the primary action is rendered with
fallback fonts, releases them, then checks the largest initial layout-shift
session window, action position and horizontal overflow. Without the benchmark
flag, the regression runs one fresh browser context per scenario.

The table reports median initial CLS before and after the fix, using seven
fresh contexts per cell, Chromium 161.0.8219.4 on Windows, production builds,
an 800 px viewport height and local fixtures. The baseline is `493c856`.
These are controlled lab measurements.

| Route | 320 px | 360 px | 390 px |
| --- | ---: | ---: | ---: |
| Organizer IT | 0.0345 → 0.0106 | 0.0363 → 0.0062 | 0.0376 → 0.0063 |
| Organizer EN | 0.1075 → 0.0053 | 0.1542 → 0.0062 | 0.1594 → 0.0063 |
| Event detail IT | 0.0534 → 0.0118 | 0.0542 → 0.0127 | 0.0529 → 0.0127 |
| Event detail EN | 0.0292 → 0.0037 | 0.1409 → 0.0036 | 0.0380 → 0.0127 |

Every corrected sample had zero measured primary-action movement and no
horizontal overflow. Playwright attaches the individual measurements and
prints them in benchmark mode.

### Organizer dashboard request order

The dashboard validates the session, then calls the ownership-scoped
`organizer_dashboard` RPC. Event rows already prove ownership. An empty
successful result requires an organizer lookup to distinguish an empty page
from a missing profile. A missing profile opens a localized recovery screen
that allows Discord to provision the profile again. A failed RPC renders the
dashboard retry state directly. Event editing and report writes still require
an organizer profile independently.

Run `npm run build` and then
`npm run test:e2e -- e2e/dashboard-lookup.spec.ts e2e/auth.spec.ts`.
The local fixture records the RPC and profile calls per synthetic session. The
tests verify that a populated dashboard or failed RPC makes no profile lookup,
an empty result triggers the lookup after the RPC, and a missing profile stays
on its recovery screen after reload in Italian and English. This measures
request count and order. Hosted latency depends on the deployment and database.

### Organizer dashboard layout

The dashboard follows the Figma organizer layout with sign-out above the
hero title on mobile and the primary publish action below it. The attributed
registrations summary spans the mobile row, while traffic metrics sit side by
side. On desktop, the featured summary is wider than each traffic metric.

Event cards show report state, declared registrations first, and a distinct
action footer. The pending-report panel links to eligible reports from the
current page. Summary totals and report coverage also apply to that page.
Report availability follows the event's time zone.

After a local build, run
`npm run test:e2e -- e2e/reports.spec.ts e2e/dashboard-contrast.spec.ts e2e/mobile-cls.spec.ts`
to verify Italian and English geometry at 360 and 1440 px, report links,
theme contrast, and mobile layout stability.

### Organizer dashboard contrast

The hero description and sign-out control use a dashboard-specific foreground
in the light theme. On the hero surface, their text contrast increased from
4.43:1 to 5.22:1. Dark and Midnight retain their existing muted foreground.

After a local build, run
`npm run test:e2e -- e2e/dashboard-contrast.spec.ts`. Playwright checks rendered
dashboard text against its solid background in Light, Dark and Midnight, plus
System with both OS color preferences. It covers the event cards, metric labels,
helper text, the publish and sign-out hover states, and a simulated dashboard
error with its retry link. The test uses 4.5:1 for normal text and 3:1 for large
text and attaches the computed ratios. It runs with local fixtures.

### Catalog games cache regression

Run `npm run build` and then `npm run test:e2e -- e2e/catalog-games-cache.spec.ts`.
Each scenario starts an isolated copy of the production server with an empty
Next.js Data Cache and a synthetic HTTP backend on loopback. The suite checks
that separate Italian and English browser contexts share one games read while
each catalog request fetches current events. It also checks that a cold-cache
games 503 leaves events visible in both languages and that the localized retry
restores the game options immediately while preserving the active country filter.
The assertions use upstream request counts and visible results.

### Publication browser tests

One event ID represents one tournament occurrence. An upcoming event without
a report can move to another future instant. At the start instant, or when an
organizer submits a report (including zero), its schedule is locked. Other
permitted edits remain available and measurements stay with the original ID.
Create a new event for a new occurrence. Duplication and cancellation are
separate workflows reserved for future work.

A first report opens the day after the event in its selected time zone.
Organizers can still correct a submitted report. To verify the lifecycle in
Italian and English, run `npm run build` followed by
`npm run test:e2e -- e2e/event-lifecycle.spec.ts --repeat-each=3 --workers=3`.
The tests use only synthetic data and attach screenshots of the editor and
report states.

The organizer event Server Action reads the form, checks the session, and
handles localized feedback, redirects, and analytics. The `saveOrganizerEvent`
use case validates the event and enforces the future-start rule for creation.
It calls an `EventWriter` supplied by the action. The Supabase adapter uses the
authenticated organizer's client for writes and ownership checks. It handles
idempotent publication by event ID and only flags a second publication for
analytics when the current request inserts the row.

Run `npm run build` and then `npm run test:e2e -- e2e/new-event.spec.ts`.
Playwright uses a dedicated synthetic organizer in the local HTTP fixture.
The test submits one publication request twice with the same bound event ID,
checks that only one event appears after reload, then edits the event and
reopens the form to verify that the changes persisted under the same ID.

The fixture keeps these writes in memory for the lifetime of the test server.
They are isolated from the seeded catalog and report scenarios. Real database
constraints and organizer isolation are covered separately by the local pgTAP
suite.

### Event cancellation

Organizers can permanently cancel their own upcoming events without a submitted
report. In the dashboard, choose **Cancel event**, check the event and its
scheduled date, then confirm. The dashboard keeps the cancelled event and its
historical metrics. Editing, rescheduling, reporting, and registration are
unavailable. The event leaves the public catalog, while its shared detail link
shows a localized cancellation notice. Previously copied external registration
URLs and redirects already issued to a browser are outside Bracketly's control.

Run `npm run build` and
`npm run test:e2e -- e2e/event-cancellation.spec.ts --repeat-each=3 --workers=3`.
The tests exercise the real Server Action with a local synthetic backend,
including an error before writing and a lost response after writing. For the
database, run pgTAP against a disposable local Supabase stack and use
`node scripts/check-event-cancellation-concurrency.mts <disposable-local-port>`
to verify competing writes and a cancellation waiting across the start instant.

### Duplicate an event

From the organizer dashboard, choose **Duplicate event** on an event you own.
Upcoming, past, reported, and cancelled events can all be used. The form
prefills title, game, description, country, format, time zone, and capacity.
Review the details, enter a future start and the registration link for the new
edition, then choose **Publish new event**. Select **Cancel** to return to the
same dashboard page without creating a row. A game that is no longer active
requires a new selection.

Publication creates a separate occurrence with a new UUID and a missing report.
The source's cancellation state, external ID, timestamps, report, and tracking
history remain on the source. Editing or cancelling the source after the form
opens leaves the prefilled draft independent. At submission the server checks
the current account and source ownership again.

Each freshly opened form generates an independent candidate UUID. A retry or
browser history entry that still holds the same form action reuses that ID.
After a committed publication, retrying that intent returns the existing result
and ignores changed draft fields. A fresh form is required to create another
occurrence. There is no stored draft to recover after leaving the form.

Verify with `npm run build` and
`npm run test:e2e -- e2e/event-duplication.spec.ts --repeat-each=3 --workers=3`.
The browser suite uses synthetic fixtures and includes a paired 360 px workflow
sample. For database checks, run the pgTAP suite on a disposable local Supabase
stack and `node scripts/check-event-duplication-concurrency.mts <disposable-local-port>`.
Duplication uses the existing schema, grants, publication guards, and tracking.

### Public landing page

Open `/welcome` in Italian or `/en/welcome` in English. Each page links to the
localized tournament catalog and organizer area. The catalog keeps its existing
URLs at `/` and `/en` and links back to the landing from its footer.

The page uses Server Components, local brand artwork, and native links. It
does not query event data or send event views. To verify the page, run
`npm run build` and `npm run test:e2e -- e2e/landing.spec.ts`. The suite covers
mobile and desktop layouts in both languages, keyboard focus, language
switching, navigation without JavaScript, and five mobile layout-shift samples.
The hero and audience grid switch to two columns when the landing container has
enough space. The base layout is a single column. The suite also checks this
transition with a constrained container inside a wide browser viewport.

Use BEM for new or updated CSS Modules. Keep selectors local to the module and
apply the base element alongside its modifier, as in `landing__cta` and
`landing__cta--primary`.


### Organizer session recovery

Guests opening an organizer route see the normal login page. If Supabase
rejects an expired session or its refresh token, Bracketly shows a localized
message and offers Discord sign-in. Temporary Auth or organizer lookup failures
show a retry link to the localized dashboard and keep the existing session
available. No provider error details are displayed.

After building, run `npm run test:e2e -- e2e/auth.spec.ts`. The local fixture
simulates an expired refresh token, an Auth service error and an organizer
lookup error. It also checks that the organizer can return to the dashboard
when the service recovers.

### Verifying registration report corrections

Run `npm run test:e2e -- e2e/report-version.spec.ts` with the local Playwright fixture. The suite covers two organizer tabs editing the same report in Italian and English, retries after a lost response, and an advisory capacity warning. Use two tabs on the same eligible event to verify manually. Save a correction in the first tab, then submit a different count or note from the second. Compare the saved value with your draft. Choosing **Use saved value** loads the confirmed report. Choosing **Save my value** submits against the reviewed version. Reload to verify persistence.

Run `npx supabase test db` against local Supabase for database assertions. The report form handles draft recovery in the hydrated browser. A draft belongs to the current page and is cleared by a full reload or navigation away.

Apply the versioned report migration before deploying the matching app. The migration removes the three-argument save RPC, so older app builds can no longer submit reports once it is applied. Coordinate the database and application rollout to keep that interval short.

## Account deletion setup and verification

Account deletion is available from the organizer dashboard in Italian and English. Apply the account analytics cleanup migration before enabling the flow. Set a server-only `ACCOUNT_DELETION_SECRET` of at least 32 characters and configure the existing `SUPABASE_SECRET_KEY` for the same project. Add the exact Bracketly URL ending in `/auth/account-deletion` to the Supabase redirect allowlist. The Discord application callback remains the Supabase Auth callback. The separate Bracketly return page requests fresh OAuth consent and checks that the returned user matches the active Bracketly account. The provider may reuse its existing Discord browser session.

Run `npm run build` and then `npm run test:e2e -- e2e/account-deletion.spec.ts e2e/auth.spec.ts`. Playwright exercises both languages at 360 px against a loopback Auth fixture, including an explicit confirmation, an unsuccessful attempt followed by retry, an account mismatch, and a session check after success. Run `npx supabase test db` with local Supabase for the database cascade and cleanup queue assertions.

An Auth user deletion queues the affected event UUIDs atomically. Follow the [account deletion policy](docs/account-deletion-policy.md) to process those entries manually. The app does not set provider retention or confirm completion of PostHog cleanup. Confirm the 90-day provider setting and test Discord OAuth with disposable credentials before enabling the flow in a hosted environment.

The account settings entry, deletion form, and completion screen are available in Italian and English. The form shows progress and disables repeated submissions while waiting for the server. Confirmation appears after the server completes the deletion. The landing uses its existing local poster and a CSS grid background. Run `npm run test:e2e -- e2e/account-deletion.spec.ts e2e/landing.spec.ts e2e/mobile-cls.spec.ts e2e/dashboard-contrast.spec.ts` after a local build to verify the visual changes and the pending state.

## User settings

Select **Account settings** next to **Sign out** in the organizer dashboard header. Settings are available at `/organizer/settings` and `/en/organizer/settings`. The current browser stores the language preference in a cookie and the theme in local storage. Both changes apply immediately. Preferences are independent of the authenticated account.

The account section links to `/organizer/settings/delete-account` and its English equivalent. Existing organizer account URLs redirect there. The Discord return endpoint remains `/auth/account-deletion`. Run `npm run build` and then `npm run test:e2e -- e2e/settings.spec.ts e2e/account-deletion.spec.ts` with local fixtures to verify both languages at 360 and 1440 CSS pixels, preference persistence after reload, and the link to the deletion flow. Language and theme appear in two columns when space permits and stack on mobile.

The organizer dashboard layout-shift check uses `e2e/mobile-cls.spec.ts`. After a production build, run `npm run test:e2e -- e2e/mobile-cls.spec.ts --grep organizer --workers=1`. Set `MOBILE_CLS_BENCHMARK=1` for seven fresh contexts per language and viewport. In local Chromium 161.0.8219.4 at 320, 360, and 390 CSS pixels, the six dashboard median CLS values matched the base revision `e05857d` after moving the link. Median CLS ranged from 0.0034 to 0.0147, and the New event action did not move during the font swap.

## Storybook

Storybook uses the repository's Next.js/Vite integration, CSS Modules, application styles, local fonts, and theme provider. The preview toolbar switches between light, dark, and midnight.

- Install dependencies with `npm ci`. If Chromium is missing, run `npx playwright install chromium`.
- Run `npm run storybook -- --ci --host 127.0.0.1` and open `http://127.0.0.1:6006`.
- Open **App / Organizer / Settings / Settings View** for the Italian and English variants. The stories render the production settings view with an explicit locale. The theme selector is interactive. The language and account controls expose their real destinations for inspection. Use the Next.js app and the Playwright fixture to exercise routing, authentication, and account deletion end to end.
- Run `npm run test:storybook` for render, interaction, and accessibility checks in local Chromium. Run `npm run build-storybook` to produce the static preview in `storybook-static/`.
- Use `npx storybook tools docs list` to find story and component IDs and `npx storybook tools docs show --id <id>` to inspect props and usage.

The settings stories require no Supabase, Discord, or PostHog credentials. Storybook is a local component preview.

### Account deletion stories

In the Storybook sidebar, open **Deletion View** for Italian and English variants of verification, confirmation, failure, and unavailability. The confirmation stories verify that the checkbox is required and show the disabled submit button while the simulated request is pending. **Deleted View** shows the completion page in both languages and verifies that the catalog link preserves the locale.

Run `npx storybook tools test run deletion-view.stories.tsx deleted-view.stories.tsx` to exercise these stories in local Chromium with accessibility checks enabled. The actions are Storybook callback spies. Use the application Playwright fixtures to test the separate route, session, and deletion integration.

### Login and organizer dashboard stories

Open **Login View** for Italian and English sign-in variants, including pending, interrupted sign-in, expired session, unavailable organizer area, unavailable sign-in, and missing organizer profile. The injected sign-in action is a Storybook callback spy. The story checks the disabled pending button without starting an OAuth request.

Open **Dashboard View** for Italian and English empty and populated dashboards, retry states, and a tracking warning. Synthetic events distinguish an outstanding report from a submitted report with zero registrations. Sign-out is simulated. Event cancellation, route navigation, and server behavior are exercised separately by the application Playwright fixtures.

Run `npx storybook tools test run login-view.stories.tsx dashboard-view.stories.tsx` to exercise these component stories and their accessibility checks in local Chromium.

The promotion summary highlights attributed registrations and shows report coverage for events on the current dashboard page. Views and clicks have separate cards. Submitted reports with zero registrations show a numeric zero, while a page with no submitted reports shows **No reports**. A container query switches from a full-width featured card above two supporting cards to three cards in one row.

After `npm run build`, run `npm run test:e2e -- e2e/reports.spec.ts e2e/dashboard-contrast.spec.ts` to check the summary in Italian and English at 360 and 1440 CSS pixels with local fixtures and to verify contrast in the supported themes. Run the existing organizer CLS benchmark with `MOBILE_CLS_BENCHMARK=1` for seven fresh contexts per locale and width. Compared with `73a699d` in Chromium 161.0.8219.4, the dashboard median CLS at 360 px moved from 0.0029 to 0.0034 in both locales. The medians at 320 and 390 px matched the baseline. The primary action moved 0 CSS pixels during the font swap in all samples.

### Shared header accessibility

The language picker includes the visible language code at the start of its accessible name (`IT Lingua` and `EN Language`). Header stories verify its accessible name and pointer interaction. Playwright verifies keyboard access on the landing. Run `npx --no-install storybook tools test run` to reproduce the Storybook step of the CI browser job locally.
