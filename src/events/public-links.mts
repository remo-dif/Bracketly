export function publicEventPath(eventId: string) {
  return `/events/${eventId}`;
}

export function registrationPath(eventId: string, source: "catalog" | "direct", token?: string, locale?: "it" | "en") {
  const query = new URLSearchParams({ src: source });
  if (token) query.set("t", token);
  if (locale === "en") query.set("lang", locale);
  return `/go/${eventId}?${query}`;
}
