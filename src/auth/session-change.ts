export const sessionChangeParam = "session-change";
export const sessionChannel = "bracketly:session";

export type SessionChange = "signed-in" | "signed-out";

export function isSessionChange(value: unknown): value is SessionChange {
  return value === "signed-in" || value === "signed-out";
}
