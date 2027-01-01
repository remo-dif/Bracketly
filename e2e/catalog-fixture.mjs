import { createServer } from "node:http";

const games = [
  { id: "00000000-0000-4000-8000-000000000101", slug: "fixture-fighter", name: "Fixture Fighter" },
  { id: "00000000-0000-4000-8000-000000000102", slug: "fixture-arena", name: "Fixture Arena" },
];
const events = Array.from({ length: 28 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  title: index === 0 ? "Torneo di prova a Roma" : `Torneo di prova ${index + 1}`,
  game_id: games[index < 14 ? 0 : 1].id,
  games: { name: games[index < 14 ? 0 : 1].name },
  starts_at: index === 0 ? "2035-02-02T23:30:00Z" : "2035-02-05T19:00:00Z",
  local_date: index === 0 ? "2035-02-03" : "2035-02-05",
  time_zone: index < 14 ? "Europe/Rome" : "Europe/Paris",
  country_code: index < 14 ? "IT" : "FR",
  format: index < 14 ? "in_person" : "online",
  capacity: 32,
  description: "Evento sintetico per verificare il catalogo.",
  registration_url: "https://example.com/signup",
}));

// This row is readable by ID only and stays outside the catalog and tracking fixtures.
const retryEvent = {
  ...events[0],
  id: "00000000-0000-4000-8000-000000000429",
  title: "Torneo di prova per il retry",
};

const persistenceEvent = {
  ...events[0],
  id: "00000000-0000-4000-8000-000000000430",
  title: "Torneo di prova per il salvataggio delle view",
  starts_at: "2035-02-06T19:00:00Z",
  local_date: "2035-02-06",
};
const persistenceMarker = Buffer.from("tracking-persistence").toString("base64url");
const metrics = [];
let rejectPersistenceViews = false;
let rejectedPersistenceWrites = 0;
const persistenceViews = () => metrics.filter(({ kind, event_id }) =>
  kind === "view" && event_id === persistenceEvent.id);
const eventStatuses = new Map();
const dashboardStatuses = new Map();
const dashboardLookupScenarios = new Map();
const organizer = { id: "00000000-0000-4000-8000-000000000411" };
const user = { id: "00000000-0000-4000-8000-000000000401", aud: "authenticated", role: "authenticated" };
const publishingOrganizer = { id: "00000000-0000-4000-8000-000000000412" };
const publishingUser = { ...user, id: "00000000-0000-4000-8000-000000000402" };
const publishedEvents = new Map();
const lifecycleCases = new Map();
const cancellationCases = new Map();
const duplicationCases = new Map();
const accountCases = new Map();

async function readJson(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  return JSON.parse(body);
}

const reportEventId = "00000000-0000-4000-8000-000000000421";
const lockedEventId = "00000000-0000-4000-8000-000000000422";
const reportRetryMarker = Buffer.from("report-retry").toString("base64url");
const duplicateReportMarker = Buffer.from("report-duplicate").toString("base64url");
const duplicateReportEventId = "00000000-0000-4000-8000-000000000426";
const reports = new Map();
const reportVersions = new Map();
const reportCapacities = new Map();
const reportCaptures = [];
let duplicateReportWrites = 0;
let reportRetryStatus = 200;
const respond = (response, body) => response.setHeader("Content-Type", "application/json").end(JSON.stringify(body));

createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url, "http://127.0.0.1:3101");
  if (pathname === "/health") {
    response.end("ok");
    return;
  }
  if (pathname === "/control/account-deletion") {
    const marker = searchParams.get("marker");
    if (request.method === "POST") {
      const { id, mismatch = false, reject = false } = await readJson(request);
      accountCases.set(marker, { id, mismatch, reject, deleted: false, calls: [] });
    }
    if (request.method === "DELETE") {
      accountCases.delete(marker);
      return response.writeHead(204).end();
    }
    return respond(response, accountCases.get(marker) ?? null);
  }
  if (pathname === "/control/view-persistence") {
    if (request.method === "POST") rejectPersistenceViews = searchParams.get("reject") === "1";
    return respond(response, { views: persistenceViews(), rejected: rejectedPersistenceWrites });
  }
  if (pathname === "/control/event-lifecycle") {
    const marker = searchParams.get("marker");
    if (request.method === "DELETE") {
      lifecycleCases.delete(marker);
      return response.writeHead(204).end();
    }
    if (request.method === "POST") {
      const { id, startsAt, count } = await readJson(request);
      lifecycleCases.set(marker, {
        event: { ...events[0], id, title: "Lifecycle tournament", starts_at: startsAt, time_zone: "UTC" },
        count, writes: [], reportNote: null,
      });
    }
    if (request.method === "PATCH") {
      const { startsAt } = await readJson(request);
      lifecycleCases.get(marker).event.starts_at = startsAt;
    }
    return respond(response, lifecycleCases.get(marker) ?? null);
  }
  if (pathname === "/control/events-status") {
    const eventId = searchParams.get("event");
    const status = Number(searchParams.get("status") ?? 200);
    if (eventId) eventStatuses.set(eventId, status);
    response.end("ok");
    return;
  }
  if (pathname === "/control/event-cancellation") {
    const id = searchParams.get("id");
    if (request.method === "DELETE") {
      cancellationCases.get(id)?.release();
      cancellationCases.delete(id);
      return response.writeHead(204).end();
    }
    if (request.method === "PATCH") cancellationCases.get(id)?.release();
    if (request.method === "POST") {
      const { marker, failure, localDate } = await readJson(request);
      const { promise: waitForRelease, resolve: release } = Promise.withResolvers();
      cancellationCases.set(id, {
        marker, failure, calls: 0, rejectedMetrics: 0, waitForRelease, release,
        event: { ...events[0], id, title: `Cancellation tournament ${localDate}`,
          local_date: localDate, starts_at: `${localDate}T18:00:00Z`, cancelled_at: null },
      });
    }
    return respond(response, cancellationCases.get(id) ?? null);
  }
  if (pathname === "/control/event-duplication") {
    const id = searchParams.get("id");
    if (request.method === "DELETE") {
      duplicationCases.delete(id);
      return response.writeHead(204).end();
    }
    if (request.method === "POST") {
      const { marker, lifecycle, failure } = await readJson(request);
      duplicationCases.set(id, {
        marker, lifecycle, failure, writes: 0, events: [],
        source: { ...events[0], id, organizer_id: organizer.id, title: `Duplication source ${id.slice(0, 6)}`,
          game_id: lifecycle === "legacy" ? "00000000-0000-4000-8000-000000000999" : events[0].game_id,
          starts_at: lifecycle === "active" ? "2091-02-02T18:00:00Z" : "2025-02-02T18:00:00Z",
          cancelled_at: lifecycle === "cancelled" ? "2025-02-01T18:00:00Z" : null },
      });
    }
    const entry = duplicationCases.get(id);
    if (request.method === "PATCH") Object.assign(entry.source, await readJson(request));
    return respond(response, entry ?? null);
  }
  if (pathname === "/control/dashboard-lookup") {
    const marker = searchParams.get("marker");
    if (request.method === "POST") {
      const mode = searchParams.get("mode");
      dashboardLookupScenarios.set(marker, { mode, calls: [] });
    }
    if (request.method === "DELETE") {
      dashboardLookupScenarios.delete(marker);
      return response.writeHead(204).end();
    }
    return respond(response, dashboardLookupScenarios.get(marker)?.calls ?? []);
  }
  if (pathname === "/control/dashboard-status") {
    const marker = searchParams.get("marker");
    const status = Number(searchParams.get("status") ?? 200);
    if (marker) dashboardStatuses.set(marker, status);
    response.end("ok");
    return;
  }
  if (pathname === "/control/report-retry") {
    reportRetryStatus = Number(searchParams.get("status"));
    if (reportRetryStatus === 503) {
      reports.set(reportRetryMarker, { note: "Confirmed fixture", count: 0 });
      reportVersions.set(reportRetryMarker, 1);
    }
    response.end("ok");
    return;
  }
  if (pathname === "/control/report-duplicates") {
    if (request.method === "POST") {
      reports.delete(duplicateReportMarker);
      reportVersions.delete(duplicateReportMarker);
      duplicateReportWrites = 0;
      reportCaptures.length = 0;
    }
    const report = reports.get(duplicateReportMarker);
    return respond(response, { rows: report ? [report] : [], writes: duplicateReportWrites, captures: reportCaptures });
  }
  if (pathname === "/control/report-version") {
    const marker = searchParams.get("marker");
    if (request.method === "DELETE") {
      reports.delete(marker);
      reportVersions.delete(marker);
      reportCapacities.delete(marker);
      return response.writeHead(204).end();
    }
    if (request.method === "PATCH") {
      const { capacity } = await readJson(request);
      reportCapacities.set(marker, capacity);
    }
    return respond(response, { report: reports.get(marker) ?? null, version: reportVersions.get(marker) ?? null });
  }
  if (pathname === "/posthog/batch" && request.method === "POST") {
    const { api_key, batch } = await readJson(request);
    if (api_key !== "playwright-local-posthog" || !Array.isArray(batch)) {
      return response.writeHead(400).end();
    }
    reportCaptures.push(...batch.filter(({ event, properties }) =>
      event === "registration_report_submitted" && properties.event_id === duplicateReportEventId));
    return response.writeHead(204).end();
  }
  // Only the synthetic publication session sees and writes its isolated event set.
  const publishing = request.headers.authorization?.endsWith(".cHVibGlzaGluZw");
  const dashboardMarker = request.headers.authorization?.split(".").at(-1);
  const account = accountCases.get(dashboardMarker);
  if (pathname === "/rest/v1/account_analytics_cleanup" && request.method === "HEAD") {
    return response.writeHead(request.headers.apikey === "local-tracking-fixture" ? 200 : 403).end();
  }
  if (pathname.startsWith("/auth/v1/admin/users/")) {
    const id = pathname.split("/").at(-1);
    const target = [...accountCases.values()].find((item) => item.id === id);
    if (request.headers.apikey !== "local-tracking-fixture" || !target) return response.writeHead(403).end();
    if (request.method === "GET") return respond(response, { user: { ...user, id } });
    if (request.method !== "DELETE") return response.writeHead(405).end();
    target.calls.push(id);
    await new Promise((resolve) => setTimeout(resolve, 450));
    if (target.reject) {
      target.reject = false;
      response.statusCode = 500;
      return respond(response, { code: "unexpected_failure", message: "Synthetic refusal" });
    }
    target.deleted = true;
    return respond(response, {});
  }
  if (account && request.method === "HEAD" &&
      ["/rest/v1/events", "/rest/v1/registration_reports"].includes(pathname)) {
    response.setHeader("Content-Range", pathname.endsWith("/events") ? "0-1/2" : "0-0/1");
    return response.end();
  }
  const duplication = [...duplicationCases.values()].find(({ marker }) => marker === dashboardMarker);
  const cancellation = [...cancellationCases.values()].find(({ marker }) => marker === dashboardMarker);
  const lifecycle = lifecycleCases.get(dashboardMarker);
  const lookupScenario = dashboardLookupScenarios.get(dashboardMarker);
  const isDuplicateReportSession = dashboardMarker === duplicateReportMarker;
  const activeReportEventId = isDuplicateReportSession ? duplicateReportEventId : reportEventId;
  const report = reports.get(dashboardMarker);
  if (pathname === "/auth/v1/token" && searchParams.get("grant_type") === "pkce") {
    const { auth_code, code_verifier } = await readJson(request);
    const oauthAccount = typeof auth_code === "string" ? accountCases.get(auth_code) : undefined;
    if ((!oauthAccount && auth_code !== "tab-sync-fixture") || !code_verifier) return response.writeHead(400).end();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const id = oauthAccount ? (oauthAccount.mismatch ? publishingUser.id : oauthAccount.id) : user.id;
    const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp })}.${oauthAccount ? auth_code : "Zml4dHVyZQ"}`;
    return respond(response, {
      access_token: token, refresh_token: "tab-sync-fixture", expires_at: exp,
      expires_in: 3600, token_type: "bearer", user: { ...user, id, user_metadata: {} },
      ...(oauthAccount ? { provider_token: "synthetic-discord-token" } : {}),
    });
  }
  if (pathname === "/auth/v1/logout" && request.method === "POST") {
    return response.writeHead(204).end();
  }
  if (pathname === "/rest/v1/users" && request.method === "POST") {
    return response.writeHead(201).end();
  }
  if (pathname === "/auth/v1/token" && searchParams.get("grant_type") === "refresh_token") {
    const { refresh_token } = await readJson(request);
    if (refresh_token === "expired-fixture") {
      response.statusCode = 400;
      return respond(response, {
        error_code: "refresh_token_not_found", message: "Invalid refresh token",
      });
    }
  }
  if (pathname === "/auth/v1/user") {
    if (account?.deleted) {
      response.statusCode = 404;
      return respond(response, { code: "user_not_found", message: "Synthetic account deleted" });
    }
    if (account) return respond(response, { ...user, id: account.id });
    if (request.headers.authorization?.endsWith(".YXV0aC1kb3du")) {
      response.statusCode = 500;
      return respond(response, { code: "unexpected_failure", message: "Fixture Auth is unavailable" });
    }
    return respond(response, publishing ? publishingUser : user);
  }
  if (pathname === "/rest/v1/organizers") {
    lookupScenario?.calls.push("organizer");
    if (lookupScenario?.mode === "missing") return respond(response, []);
    if (request.headers.authorization?.endsWith(`.${Buffer.from("organizer-down").toString("base64url")}`)) {
      response.statusCode = 503;
      return respond(response, { code: "PGRST000", message: "Fixture lookup is unavailable" });
    }
    return respond(response, [publishing ? publishingOrganizer : organizer]);
  }
  if (pathname === "/rest/v1/registration_reports") {
    if (lifecycle && searchParams.get("event_id") === `eq.${lifecycle.event.id}`) {
      return respond(response, lifecycle.count === null ? [] : [{ note: lifecycle.reportNote }]);
    }
    return respond(response, report && searchParams.get("event_id") === `eq.${activeReportEventId}` ? [report] : []);
  }
  if (pathname === "/rest/v1/rpc/organizer_dashboard" && lookupScenario) {
    lookupScenario.calls.push("dashboard");
    if (lookupScenario.mode === "error") return response.writeHead(503).end();
    if (lookupScenario.mode !== "populated") return respond(response, []);
  }
  if (pathname === "/rest/v1/rpc/cancel_event" || pathname === "/rest/v1/rpc/cancelled_event_notice") {
    const { target_event } = await readJson(request);
    const entry = cancellationCases.get(target_event);
    if (pathname.endsWith("cancelled_event_notice")) {
      if (!entry?.event.cancelled_at) return respond(response, []);
      const { id, title, starts_at, time_zone } = entry.event;
      return respond(response, [{ id, title, starts_at, time_zone }]);
    }
    if (!entry || entry !== cancellation) return respond(response, "unavailable");
    entry.calls++;
    if (entry.calls === 1) await entry.waitForRelease;
    if (entry.event.cancelled_at) return respond(response, "already_cancelled");
    if (entry.calls === 1 && entry.failure === "before") return response.writeHead(500).end();
    entry.event.cancelled_at = new Date().toISOString();
    if (entry.calls === 1 && entry.failure === "after") return response.writeHead(500).end();
    return respond(response, "cancelled");
  }
  if (pathname === "/rest/v1/rpc/read_registration_report" || pathname === "/rest/v1/rpc/save_registration_report") {
    const args = await readJson(request);
    const id = lifecycle ? lifecycle.event.id : activeReportEventId;
    const current = args.target_event === id
      ? lifecycle
        ? lifecycle.count === null ? null : { count: lifecycle.count, note: lifecycle.reportNote }
        : report
      : null;
    const capacity = reportCapacities.has(dashboardMarker) ? reportCapacities.get(dashboardMarker) : 32;
    const version = current ? reportVersions.get(dashboardMarker) ?? 1 : null;
    const open = lifecycle
      ? current !== null && current !== undefined || Date.parse(lifecycle.event.starts_at) < Date.now() - 86_400_000
      : args.target_event === id;
    if (pathname.endsWith("read_registration_report")) {
      if (cancellation || duplication || (args.target_event !== id && args.target_event !== lockedEventId)) return respond(response, []);
      return respond(response, [{
        title: lifecycle?.event.title ?? (open ? "Evento concluso" : "Evento di oggi"),
        time_zone: lifecycle?.event.time_zone ?? "Europe/Rome",
        opens_on: open ? "2035-02-03" : "2035-02-04",
        report_open: open, capacity, declared_count: current?.count ?? null,
        note: current?.note ?? null, version,
      }]);
    }
    if (dashboardMarker === reportRetryMarker && reportRetryStatus === 503) return response.writeHead(503).end();
    if (!open || args.target_event !== id || cancellation || duplication) {
      response.statusCode = 403;
      return respond(response, { code: "42501", message: "report_unavailable" });
    }
    if (isDuplicateReportSession) duplicateReportWrites++;
    const intended = { count: args.report_count, note: args.report_note };
    if (current?.count === intended.count && current?.note === intended.note) {
      return respond(response, { status: "unchanged", ...current, version, capacity });
    }
    if (args.expected_version !== version) {
      return respond(response, { status: "conflict", ...current, version, capacity });
    }
    const nextVersion = (version ?? 0) + 1;
    reportVersions.set(dashboardMarker, nextVersion);
    if (lifecycle) {
      lifecycle.count = intended.count;
      lifecycle.reportNote = intended.note;
    } else {
      reports.set(dashboardMarker, intended);
    }
    return respond(response, { status: version === null ? "created" : "updated", ...intended, version: nextVersion, capacity });
  }
  if (pathname === "/rest/v1/rpc/organizer_dashboard") {
    const args = await readJson(request);
    if (duplication && pathname.endsWith("organizer_dashboard")) {
      return respond(response, [duplication.source, ...duplication.events].map((event) => {
        const isSource = event.id === duplication.source.id;
        const declared = duplication.lifecycle === "zero" ? 0 : duplication.lifecycle === "reported" ? 5 : null;
        return { id: event.id, title: event.title, starts_at: event.starts_at, time_zone: event.time_zone,
          cancelled_at: event.cancelled_at ?? null, opens_on: "2091-02-03", report_open: isSource && declared !== null,
          declared_count: isSource ? declared : null, views: isSource ? 3 : 0, clicks: isSource ? 2 : 0 };
      }));
    }
    if (cancellation && pathname.endsWith("organizer_dashboard")) {
      const { id, title, starts_at, time_zone, cancelled_at, local_date } = cancellation.event;
      return respond(response, !args.target_event || args.target_event === id ? [{
        id, title, starts_at, time_zone, cancelled_at, can_cancel: !cancelled_at,
        opens_on: local_date, report_open: false, declared_count: null, views: 2, clicks: 3,
      }] : []);
    }
    if (lifecycle) {
      const { event, count } = lifecycle;
      const opensOn = new Date(Date.parse(event.starts_at) + 86_400_000).toISOString().slice(0, 10);
      const row = {
        id: event.id, title: event.title, starts_at: event.starts_at, time_zone: event.time_zone,
        views: 2, clicks: 3, declared_count: count, opens_on: opensOn,
        report_open: count !== null || new Date().toISOString().slice(0, 10) >= opensOn,
      };
      return respond(response, !args.target_event || args.target_event === event.id ? [row] : []);
    }
    const dashboardStatus = dashboardMarker ? dashboardStatuses.get(dashboardMarker) : 200;
    if (pathname.endsWith("organizer_dashboard") && dashboardStatus && dashboardStatus !== 200) {
      response.writeHead(dashboardStatus).end();
      return;
    }
    if (publishing) {
      return respond(response, [...publishedEvents.values()].reverse().map(({ id, title, starts_at, time_zone }) => ({
        id, title, starts_at, time_zone, views: 0, clicks: 0, declared_count: null,
        opens_on: starts_at.slice(0, 10), report_open: false,
      })));
    }
    if (dashboardMarker === persistenceMarker) {
      const row = {
        id: persistenceEvent.id, title: persistenceEvent.title, starts_at: persistenceEvent.starts_at,
        time_zone: persistenceEvent.time_zone, views: persistenceViews().length, clicks: 0,
        declared_count: null, opens_on: "2035-02-07", report_open: false,
      };
      return respond(response, !args.target_event || args.target_event === row.id ? [row] : []);
    }
    const dashboard = [
      { id: activeReportEventId, title: "Evento concluso", starts_at: "2035-02-02T18:00:00+00:00",
        time_zone: "Europe/Rome", views: 14, clicks: 6, declared_count: report?.count ?? null,
        opens_on: "2035-02-03", report_open: true },
      { id: lockedEventId, title: "Evento di oggi", starts_at: "2035-02-03T19:00:00+00:00",
        time_zone: "Europe/Rome", views: 0, clicks: 0, declared_count: null,
        opens_on: "2035-02-04", report_open: false },
    ];
    return respond(response, dashboard.filter(({ id }) => !args.target_event || args.target_event === id));
  }
  if (pathname === "/rest/v1/games") {
    response.setHeader("Content-Type", "application/json").end(JSON.stringify(games));
    return;
  }
  if (pathname === "/rest/v1/rpc/record_event_metrics" && request.method === "POST") {
    const { metric_kind, samples } = await readJson(request);
    if (rejectPersistenceViews && metric_kind === "view" && samples.some(({ event_id }) => event_id === persistenceEvent.id)) {
      rejectedPersistenceWrites++;
      response.statusCode = 503;
      return respond(response, { code: "fixture_unavailable", message: "Synthetic persistence failure" });
    }
    const accepted = samples.filter(({ event_id }) => {
      const entry = cancellationCases.get(event_id);
      if (!entry?.event.cancelled_at) return true;
      entry.rejectedMetrics++;
      return false;
    });
    metrics.push(...accepted.map((sample) => ({ kind: metric_kind, ...sample })));
    return respond(response, accepted);
    return;
  }
  if (pathname === "/metrics") {
    response.setHeader("Content-Type", "application/json").end(JSON.stringify(metrics));
    return;
  }
  if (pathname !== "/rest/v1/events") {
    response.writeHead(404).end();
    return;
  }
  const eventId = searchParams.get("id")?.replace(/^eq\./, "");
  const source = duplicationCases.get(eventId);
  if (duplication && searchParams.has("organizer_id")) {
    if (request.method === "GET") {
      const ids = searchParams.get("id")?.match(/[0-9a-f-]{36}/g) ?? [];
      return respond(response, [duplication.source, ...duplication.events].filter(({ id }) => ids.includes(id)));
    }
  }
  if (duplication && request.method === "POST") {
    const row = await readJson(request);
    if (row.organizer_id !== organizer.id) return response.writeHead(403).end();
    duplication.writes++;
    if (duplication.events.some(({ id }) => id === row.id)) return respond(response, []);
    if (duplication.writes === 1 && duplication.failure === "before") return response.writeHead(500).end();
    duplication.events.push({ ...row, is_second_publication: false });
    if (duplication.writes === 1 && duplication.failure === "after") return response.writeHead(500).end();
    return respond(response, [{ id: row.id }]);
  }
  if (source && searchParams.has("organizer_id")) return respond(response, []);
  const duplicated = eventId && [...duplicationCases.values()].flatMap(({ events }) => events).find(({ id }) => id === eventId);
  if (duplicated) return respond(response, [{ ...duplicated, games: games.find(({ id }) => id === duplicated.game_id) }]);
  const cancellationById = cancellationCases.get(eventId);
  if (cancellationById) {
    const row = cancellationById.event;
    if (request.method === "PATCH") return respond(response, []);
    if (row.cancelled_at && (cancellationById !== cancellation || searchParams.has("cancelled_at"))) {
      return respond(response, []);
    }
    return respond(response, [row]);
  }
  if (lifecycle && eventId === lifecycle.event.id) {
    const { event, count, writes } = lifecycle;
    if (request.method === "PATCH") {
      const updates = await readJson(request);
      writes.push(updates);
      const changed = updates.starts_at !== undefined && updates.starts_at !== event.starts_at ||
        updates.time_zone !== undefined && updates.time_zone !== event.time_zone;
      const reason = count !== null ? "event_schedule_reported"
        : Date.parse(event.starts_at) <= Date.now() ? "event_schedule_started" : null;
      if (changed && reason) {
        response.statusCode = 400;
        return respond(response, { code: "P0001", message: reason });
      }
      Object.assign(event, updates);
      return respond(response, [{ id: event.id }]);
    }
    return respond(response, [{ ...event, registration_reports: count === null ? null : { event_id: event.id } }]);
  }
  const eventStatus = eventId ? eventStatuses.get(eventId) : 200;
  if (eventStatus && eventStatus !== 200) {
    response.writeHead(eventStatus).end();
    return;
  }

  if (publishing) {
    const id = searchParams.get("id")?.replace(/^eq\./, "");
    if (request.method === "POST") {
      const row = await readJson(request);
      if (row.organizer_id !== publishingOrganizer.id) return response.writeHead(403).end();
      const ignoreDuplicates = request.headers.prefer?.includes("resolution=ignore-duplicates");
      if (publishedEvents.has(row.id)) {
        if (ignoreDuplicates && searchParams.get("on_conflict") === "id") return respond(response, []);
        return response.writeHead(409).end();
      }
      publishedEvents.set(row.id, { ...row, is_second_publication: false });
      return respond(response, [{ id: row.id }]);
    }
    if (searchParams.get("organizer_id") !== `eq.${publishingOrganizer.id}`) return response.writeHead(403).end();
    const row = publishedEvents.get(id);
    if (request.method === "PATCH") {
      const updates = await readJson(request);
      if (!row) return respond(response, []);
      publishedEvents.set(id, { ...row, ...updates });
      return respond(response, [{ id }]);
    }
    return respond(response, row ? [row] : []);
  }

  let candidates = events;
  const cancellationByDate = [...cancellationCases.values()].find(({ event }) =>
    searchParams.get("local_date") === `eq.${event.local_date}`);
  if (cancellationByDate) candidates = cancellationByDate.event.cancelled_at ? [] : [cancellationByDate.event];
  if (searchParams.has("local_date")) {
    const duplicatesForDate = [...duplicationCases.values()].flatMap(({ events }) => events)
      .filter(({ starts_at }) => searchParams.get("local_date") === `eq.${starts_at.slice(0, 10)}`)
      .map((row) => ({ ...row, local_date: row.starts_at.slice(0, 10), games: games.find(({ id }) => id === row.game_id) }));
    candidates = [...candidates, ...duplicatesForDate];
  }
  if (eventId === retryEvent.id) candidates = [retryEvent];
  // The tracking event is visible only by ID or through its dedicated catalog date.
  if (eventId === persistenceEvent.id || searchParams.get("local_date") === `eq.${persistenceEvent.local_date}`) {
    candidates = [persistenceEvent];
  }
  const matching = candidates.filter((event) => {
    const fields = {
      "games.slug": games.find(({ id }) => id === event.game_id).slug,
      country_code: event.country_code,
      format: event.format,
      local_date: event.local_date,
      id: event.id,
    };
    return Object.entries(fields).every(([key, value]) => !searchParams.has(key) || searchParams.get(key) === `eq.${value}`);
  });
  const offset = Number(searchParams.get("offset") ?? 0);
  const limit = Number(searchParams.get("limit") ?? matching.length);
  response.setHeader("Content-Type", "application/json").end(JSON.stringify(matching.slice(offset, offset + limit)));
}).listen(3101, "127.0.0.1");
