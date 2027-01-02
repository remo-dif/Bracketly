import { z } from "zod";
import { parseReportCount } from "./report-count.mts";

export const reportSchema = z.object({
  count: z.string().transform((value, context) => {
    const count = parseReportCount(value);
    if (count !== null) return count;
    context.addIssue({ code: "custom", message: "Invalid registration count" });
    return z.NEVER;
  }),
  note: z.string().max(500).transform((value) =>
    value.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, "").trim() || null),
});

export const reportSnapshot = z.object({
  count: z.number().int().nonnegative(),
  note: z.string().nullable(),
  version: z.number().int().positive(),
});
export type ReportSnapshot = z.infer<typeof reportSnapshot>;

export const dashboardPageSize = 20;
export const dashboardMaxPage = 50001;

export function dashboardPage(value: unknown) {
  const parsed = z.string().regex(/^[1-9]\d{0,4}$/).transform(Number)
    .pipe(z.number().max(dashboardMaxPage)).safeParse(value);
  return parsed.success ? parsed.data : 1;
}

export const dashboardRows = z.array(z.object({
  id: z.uuid(),
  title: z.string(),
  starts_at: z.iso.datetime({ offset: true }),
  time_zone: z.string(),
  views: z.number().int().nonnegative(),
  clicks: z.number().int().nonnegative(),
  declared_count: z.number().int().nonnegative().nullable(),
  opens_on: z.iso.date(),
  report_open: z.boolean(),
  cancelled_at: z.iso.datetime({ offset: true }).nullable().optional(),
  can_cancel: z.boolean().optional(),
}));
