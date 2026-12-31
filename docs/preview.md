# Vercel Preview

## Release checks

Run these checks against the working tree you plan to deploy:

```sh
npm ci
npm run lint
npm run typecheck
npm test
npx supabase test db
npm run build
npm run test:e2e
```

The database suite targets a local Supabase stack with all migrations applied. The browser suite uses synthetic data and starts the production build locally. Run package advisories with `npm audit` separately.

## Configure the Preview environment

Use the intended Vercel team and Bracketly project with an explicit **Preview** target. Verify the target before submitting a deploy. A plain first CLI deployment can target Production. See [Deploying from Vercel CLI](https://vercel.com/docs/cli/deploying-from-cli).

| Variable | Preview setting |
| --- | --- |
| `SUPABASE_URL` | HTTPS URL of the Supabase project approved for preview use. |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable key for the same project. |
| `APP_ORIGIN` | Exact HTTPS preview origin without a trailing slash. If omitted on Vercel Preview, the app uses the generated deployment URL from `VERCEL_URL`. |
| `SUPABASE_SECRET_KEY`, `TRACKING_SECRET` | Optional server-only settings. Configure both for a preview that is approved to write tracking data. Omit both for UI-only smoke tests. |
| `POSTHOG_PROJECT_KEY`, `POSTHOG_REGION` | Optional. Enable only after deciding how to separate preview analytics and reviewing privacy settings. |

`DATABASE_URL` is used by the local Drizzle connectivity check. The Vercel app uses Supabase's HTTPS API. Keep local environment files out of the deployment artifact and store approved credentials in Vercel's Preview environment.

In Supabase Auth, add the exact preview origin followed by `/auth/callback` to **Redirect URLs**. Keep the existing Discord application callback pointed at Supabase. Use the same preview hostname in the browser as the one configured for the callback. With `VERCEL_URL`, add the callback after getting the deployment URL and repeat when the deployment URL changes. See the [Supabase redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls).

## Smoke test the Preview

1. Open the Vercel deployment URL and confirm the deployment environment is **Preview**.
2. Open the catalog, apply a filter, open an upcoming event and check its share URL and **Iscriviti** destination.
3. Check that a guest opening `/organizer` is redirected to login. Use Discord consent with a test organizer account and confirm that the callback returns to the organizer area.
4. With an approved test dataset, verify a report for an eligible event. If preview tracking is enabled, verify its view and click in the intended test data.
5. Check browser console errors and Vercel runtime logs. Confirm that security headers are present on HTML responses. If deployment protection is enabled, use your authorized Vercel session to open the preview.

## Security and launch decisions

The preview CSP limits resources to the app origin, blocks embedding and plug-ins, and allows Next.js inline bootstrap code and styles. Production builds omit `unsafe-eval`. The app adds clickjacking, MIME-sniffing, referrer and permissions headers. Preview responses carry a no-index directive, which is not an access control.

Approval of a preview does not authorize public launch. Resolve the 18+ terms, privacy notice, analytics data retention, external data deletion procedures and provider terms before production. Keep start.gg imports outside the current scope.

## Function region

Automatic Vercel Preview deployments from the Git branch `dev` run the Italian and English catalog functions
in Dublin (`dub1`), near the dedicated Supabase Preview database in Ireland.
The programmatic deployment configuration applies this override only when
Vercel sets both `VERCEL_ENV=preview` and `VERCEL_GIT_COMMIT_REF=dev`.

To verify, open the new deployment in Vercel and check that its environment
is Preview and its Git branch is `dev`. Load the authenticated catalog and
inspect its HTML response in DevTools Network. On a cache miss, look for
`dub1` in the response's `x-vercel-id` and compare the document's TTFB
across several reloads.

### Verify dev Preview view tracking and the organizer dashboard

The catalog and public event detail forward same-origin cookies on view requests in the Vercel Preview of the dev branch so Deployment Protection can recognize the authorized browser. Other deployments omit cookies for view requests. Bracketly does not set a tracking cookie.

Run the fixture suites after a local build. In PowerShell, rerun tracking with the simulated Preview settings.

```powershell
npm run test:e2e -- e2e/tracking.spec.ts e2e/reports.spec.ts
$env:VERCEL_ENV = 'preview'
$env:VERCEL_GIT_COMMIT_REF = 'dev'
npm run test:e2e -- e2e/tracking.spec.ts
Remove-Item Env:VERCEL_ENV, Env:VERCEL_GIT_COMMIT_REF
```

The local tracking test uses a dedicated event and organizer session. It first
rejects the metrics RPC and checks that the browser still receives HTTP 204
while the fixture and dashboard counts stay unchanged. It then restores writes,
opens the event from the catalog and on its detail page, verifies one stored
view from each source, and checks that the event count increases by two after
reloading the dashboard. The fixture stores the rows in memory.

HTTP 204 confirms that the route handled the request. The view write runs
after the response. To verify an authorized dev Preview separately, record a
demo event's view count, bring its catalog card and detail page into view,
check the POST responses, and reload the organizer dashboard to confirm that
the event count increases. Use a demo event with no concurrent test traffic
so the count can be attributed to that check.

Compare the organizer dashboard with the Figma layout at 360 px in Italian
and English. Check the hero, totals, event actions and the metrics help panel.
The totals cover the current page, and a confirmed zero is distinct from a
missing report.
