# Bracketly

Bracketly helps players discover fighting game tournaments and helps organizers measure registrations attributed to Bracketly. This repository starts with a local development setup and a minimal Italian landing page.

## Requirements

- Node.js 24 and npm
- Docker or a compatible running container engine for local Supabase

## Local setup

1. Run `npm ci`.
2. Copy `.env.example` to `.env.local` (PowerShell: `Copy-Item .env.example .env.local`).
3. Run `npx supabase start`. The first run downloads container images. Use `npx supabase status` to see the local database and Studio addresses.
4. Run `npm run db:check` to execute a read-only query through Drizzle. Keep database credentials server-side. The example credentials are for the local stack.
5. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Run `npx supabase stop` when done with the local database.

The starter page also runs independently of the local database. See the [Supabase CLI guide](https://supabase.com/docs/guides/local-development) for container requirements.

## Database schema and RLS

On an already running local stack, apply pending migrations and load the starter games:

```sh
npx supabase migration up
npx supabase db query --file supabase/seed.sql
npm run db:check
npx supabase test db
```

These commands target the local stack. The seed can be run repeatedly. The pgTAP suite uses fixture rows inside a rolled-back transaction. See the [database design notes](supabase/SCHEMA.md) and [Supabase database testing guide](https://supabase.com/docs/guides/database/testing).

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser smoke test starts the production build on port 3100. It verifies the Italian landing page at a narrow viewport with JavaScript disabled.

## Discord sign-in

1. In the Discord Developer Portal, create an application. Under **OAuth2**, add the Supabase callback URL. For the default local stack use `http://127.0.0.1:54321/auth/v1/callback`. For hosted Supabase use the exact callback shown in its Discord provider settings.
2. For local Supabase, set `SUPABASE_AUTH_EXTERNAL_DISCORD_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_DISCORD_SECRET` in the shell that starts Supabase. Set `auth.external.discord.enabled` to `true` in `supabase/config.jsonc` locally and restart the stack with `npx supabase stop` followed by `npx supabase start`. Keep credentials out of Git. For hosted Supabase, configure the provider in the dashboard and allow the exact Bracketly URL ending in `/auth/callback` under Auth URL Configuration.
3. Add `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `APP_ORIGIN` to `.env.local` using the example. Obtain the local key from `npx supabase status`. Use a publishable key here. The app writes profiles through the signed-in session and RLS.
4. Run `npm run dev` and open [127.0.0.1:3000/login](http://127.0.0.1:3000/login). Use the same host as `APP_ORIGIN` throughout the flow so the PKCE cookie is available when Discord returns.

To verify manually, open `/organizer` in a private window and check that it redirects to `/login`. Sign in with Discord, confirm that you land on `/organizer`, and reload the page to verify the session persists. Sign out and confirm that revisiting `/organizer` returns to the login page. Repeat sign-in and check in local Supabase Studio that the account still has a single row in each of `public.users` and `public.organizers`. Canceling Discord authorization should return to a retry message.

The browser suite covers guest access, callback rejection and the fixed failure destination without provider credentials. A live Discord account and OAuth configuration are required to verify consent, session creation and sign-out end to end. The app copies a bounded display name into its own tables. Review the data Supabase Auth receives from Discord and Discord's terms before launching. See [Supabase's Discord setup guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-discord).

## Decisions

- Use the App Router and Server Components by default. Keep Italian, English and French message keys aligned. Italian is the initial locale.
- Use Tailwind with project-owned semantic tokens compatible with shadcn conventions. Add UI primitives when a feature needs them. Target current Chrome, Edge, Firefox and Safari using Baseline Widely Available web features as a default.
- Keep SQL migrations as the source of truth for the database, including RLS. Review how each database connection enforces user identity before writing application queries. An administrative connection can bypass RLS.
- Capture event date, local time and organizer-selected IANA timezone when publishing. Preserve the timezone alongside the resolved instant.
- Before launch, resolve the project's 18+ terms, analytics privacy and retention decisions, Discord terms and any future start.gg import permissions.

## Manual event publishing

Apply the pending local migration with `npx supabase migration up`, then load the starter games with `npx supabase db query --file supabase/seed.sql` if needed. Start the app and sign in with Discord.

1. In the organizer area, choose **Nuovo evento**. Enter a future date and time in the selected timezone, choose a game, country and format, and fill in the remaining fields with an HTTPS registration link.
2. Select **Pubblica evento** and confirm the success message and the new entry under **I tuoi eventi**.
3. Open the event from the list. Confirm that the form displays the original local date, time and timezone. Edit the title, select **Salva modifiche**, and check that the list shows the new title.
4. On a narrow viewport, tab through the form and confirm that focus is visible. Try an HTTP link and a nonexistent daylight-saving time such as `2027-03-28T02:30` in `Europe/Rome`. Confirm that the error is shown and the remaining inputs are preserved.

Organizers can publish up to five events in a rolling hour. Postgres enforces the limit across app instances. Each create form has an idempotency ID so a replay cannot create another row. The database test suite covers the limit, replay and inactive games. The app uses the authenticated organizer context for all event reads and writes. The form uses a scoped CSS Module and project-wide color tokens. Time validation runs on the server and rejects skipped or repeated local times at daylight-saving transitions.

Run `npm test` for the event validation tests and `npx supabase test db` for database policies, replay and rate-limit tests. Run `npm run build` followed by `npm run test:e2e` to check the guest route guard against the production build.

## Performance baseline

The starter route should be static in the production build, usable without client JavaScript and free of third-party runtime requests. When the catalog exists, use deterministic fixture data and repeated production-build browser runs. Record revision, Chromium version, viewport, network and CPU settings, cache state, median and variability. Measure time to visible event cards and filter results, document LCP and CLS, and report laboratory timings separately from field INP.
