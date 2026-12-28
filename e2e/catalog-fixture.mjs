import { createServer } from "node:http";

const games = [
  { id: "1", slug: "fixture-fighter", name: "Fixture Fighter" },
  { id: "2", slug: "fixture-arena", name: "Fixture Arena" },
];
const events = Array.from({ length: 28 }, (_, index) => ({
  id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  title: index === 0 ? "Torneo di prova a Roma" : `Torneo di prova ${index + 1}`,
  game_id: index < 14 ? "1" : "2",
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

const metrics = [];
const organizer = { id: "00000000-0000-4000-8000-000000000411" };
const user = { id: "00000000-0000-4000-8000-000000000401", aud: "authenticated", role: "authenticated" };
const reportEventId = "00000000-0000-4000-8000-000000000421";
const lockedEventId = "00000000-0000-4000-8000-000000000422";
let report = null;
const respond = (response, body) => response.setHeader("Content-Type", "application/json").end(JSON.stringify(body));

createServer(async (request, response) => {
  const { pathname, searchParams } = new URL(request.url, "http://127.0.0.1:3101");
  if (pathname === "/health") {
    response.end("ok");
    return;
  }
  if (pathname === "/auth/v1/user") return respond(response, user);
  if (pathname === "/rest/v1/organizers") return respond(response, [organizer]);
  if (pathname === "/rest/v1/registration_reports") {
    return respond(response, report && searchParams.get("event_id") === `eq.${reportEventId}` ? [report] : []);
  }
  if (pathname === "/rest/v1/rpc/organizer_dashboard" || pathname === "/rest/v1/rpc/save_registration_report") {
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const args = JSON.parse(raw);
    if (pathname.endsWith("save_registration_report")) {
      if (args.target_event !== reportEventId) return response.writeHead(403).end();
      const first = report === null;
      report = { note: args.report_note, count: args.report_count };
      return respond(response, first);
    }
    const dashboard = [
      { id: reportEventId, title: "Evento concluso", starts_at: "2035-02-02T18:00:00+00:00",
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
    let body = "";
    for await (const chunk of request) body += chunk;
    const { metric_kind, samples } = JSON.parse(body);
    metrics.push(...samples.map((sample) => ({ kind: metric_kind, ...sample })));
    response.setHeader("Content-Type", "application/json").end(JSON.stringify(samples));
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

  const matching = events.filter((event) => {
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
