export function publicEventPath(eventId: string) {
  return `/events/${eventId}`;
}

export function registrationPath(eventId: string, source: "catalog" | "direct", token?: string) {
  const query = new URLSearchParams({ src: source });
  if (token) query.set("t", token);
  return `/go/${eventId}?${query}`;
}
