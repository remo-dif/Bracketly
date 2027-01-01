export type ScheduleLock = "scheduleReported" | "scheduleStarted";

export function scheduleLock(startsAt: string, hasReport: boolean, now: number): ScheduleLock | undefined {
  if (hasReport) return "scheduleReported";
  if (Date.parse(startsAt) <= now) return "scheduleStarted";
}
