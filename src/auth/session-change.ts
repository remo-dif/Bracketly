export const sessionChangeParam = "session-change";
export const sessionChannel = "bracketly:session";

export function isSessionChange(value: unknown): value is "signed-in" | "signed-out" {
  return value === "signed-in" || value === "signed-out";
}
