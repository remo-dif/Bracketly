import { z } from "zod";

export const reportSchema = z.object({
  count: z.string().regex(/^(0|[1-9]\d{0,9})$/)
    .transform(Number).pipe(z.number().int().max(2147483647)),
  note: z.string().max(500).transform((value) =>
    value.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, "").trim() || null),
});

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
