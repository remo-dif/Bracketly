# Account deletion policy proposal

Status: approved for implementation. Evidence: [local account deletion audit](account-deletion-audit.md).

## Bracketly account and owned data

- Require a current authenticated session, recent Discord reauthentication, and an explicit confirmation. Show the number of owned events and reports affected. Determine the account to delete from the verified server session.
- Remove the Auth account, profile, organizer record, and all owned Bracketly events, including upcoming and cancelled events. Owned public pages should become unavailable and disappear from the catalog. Explain that registration on the organizer's external platform is separate and that removing a Bracketly event does not cancel the tournament.
- Delete the owned events' registration reports, notes, tracked views, and clicks. A report containing zero registrations follows the same rule as any other report. Leave shared games and other organizers' records unchanged.
- End the Bracketly session and clear application authentication state. Explain which steps are complete when external cleanup is pending. Repeating an already accepted request should resume pending cleanup without creating another request.
- Document backup expiry and recovery separately. A restored environment must respect completed deletion requests before returning to service. Confirm the actual backup windows before publishing this language.

## PostHog retention and deletion

- Propose a rolling **90-day retention window for raw product events** during the MVP. This gives organizers time to publish a second event and allows comparison of successive monthly cohorts. Verify the project's effective configuration and available plan controls before enabling production analytics. If the limit cannot be enforced, keep production capture disabled until a workable shorter-retention process or a revised policy is approved. [PostHog retention controls](https://posthog.com/docs/settings/organizations)
- Delete existing analytics associated with the organizer's owned event UUIDs when an account is deleted, even if those records are younger than 90 days. Each capture has its own random distinct ID, so select events using the Bracketly event UUID property and the four known event names in the correct PostHog project. Confirm the match count before requesting deletion. [PostHog event deletion](https://posthog.com/docs/privacy/data-storage#deleting-specific-events)
- Keep the minimum cleanup record needed to finish the request, such as the owned event UUIDs and the provider request status. Record it before the cascade removes the mapping. Restrict access, retain it while cleanup is pending, and purge the UUID list after verification. Use a manual admin procedure for the MVP. Stop new capture for the deleted events, verify completion in PostHog, and check for late arrivals before closing the request. [PostHog data storage and deletion](https://posthog.com/docs/privacy/data-storage)
- Keep aggregate MVP metrics beyond 90 days only if they cannot reasonably be linked back to an event or person. Exclude event UUIDs and distinctive small groups from retained rollups. Treat exported or downstream copies as a separate cleanup responsibility.

## Decisions for approval

1. Confirm that deleting an organizer account also removes upcoming events and their public links immediately after successful deletion.
2. Approve the 90-day target and assign an operator to handle PostHog cleanup and verify retention controls.
3. Review the privacy notice and the procedure for erasure requests, exceptions, backups, and external services before launch. The 90-day window is a proposed product policy subject to that review. [GDPR, Articles 5 and 17](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/)

## Manual PostHog cleanup runbook

Read pending entries in `public.account_analytics_cleanup` using an authorized server-side role. In the corresponding PostHog project, preview matches against the queued Bracketly event UUIDs in `properties.event_id` and the four event names listed in the audit. Submit the specific event deletion request after checking the match count. Follow up on requests that fail or are still pending. Recheck for deliveries that arrived while the deletion was processing, then remove the processed queue row. Keep the queue entry until verification succeeds. Access to the queue is restricted to operational roles. No integration calls PostHog automatically.

## Account deletion screens

The settings flow shows the data affected by deletion alongside two ordered
steps on desktop. On mobile, the data summary appears above both steps.
The confirmation control is visible from the start. It becomes available
after Discord reverification, and the final button requires explicit consent.
The UI shows a pending message while the server processes deletion. The
successful action redirects to the localized account-deleted screen.

To verify the redesign against local fixtures:

```sh
npm run build
npm run test:e2e -- e2e/account-deletion.spec.ts
npm run test:storybook -- src/app/organizer/settings/delete-account/deletion-view.stories.tsx src/app/account-deleted/deleted-view.stories.tsx
```

Playwright covers Italian and English at 360 and 1440 CSS pixels. It checks
panel placement, horizontal overflow, verification, explicit confirmation,
the pending state, retry, and the localized catalog link after completion.
Each test uses synthetic accounts and a local Discord callback fixture.
