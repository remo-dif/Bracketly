import { Temporal } from "@js-temporal/polyfill";
import countries from "i18n-iso-countries";
import { z } from "zod";

export const countryCodes = Object.keys(countries.getAlpha2Codes());
export const timeZones = ["UTC", ...Intl.supportedValuesOf("timeZone")];

const plainText = (max: number) => z.string()
  .transform((value) => value.normalize("NFC").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f<>]/g, "").trim())
  .pipe(z.string().min(1).max(max));

export const eventDetailsSchema = z.object({
  title: plainText(120),
  game_id: z.uuid(),
  country_code: z.enum(countryCodes),
  format: z.enum(["online", "in_person"]),
  capacity: z.string().regex(/^[1-9]\d{0,9}$/).transform(Number).pipe(z.number().max(2147483647)),
  registration_url: z.string().trim().max(2048).regex(/^https:\/\/[^\s\\]+$/)
    .pipe(z.url({ protocol: /^https$/ }))
    .refine((value) => {
      const url = new URL(value);
      return !url.username && !url.password;
    }),
  description: plainText(500),
});

export const eventSchema = eventDetailsSchema.extend({
  localStart: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  time_zone: z.enum(timeZones),
}).transform(({ localStart, ...fields }, context) => {
  try {
    const instant = Temporal.ZonedDateTime.from(`${localStart}[${fields.time_zone}]`, {
      disambiguation: "reject",
    }).toInstant();
    return { ...fields, starts_at: instant.toString() };
  } catch {
    context.addIssue({ code: "custom", path: ["localStart"], message: "Invalid or ambiguous local time" });
    return z.NEVER;
  }
});

export function formatLocalStart(instant: string, timeZone: string) {
  return Temporal.Instant.from(instant).toZonedDateTimeISO(timeZone).toPlainDateTime()
    .toString({ smallestUnit: "minute" });
}
