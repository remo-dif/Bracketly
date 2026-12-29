import { isAuthSessionMissingError, type AuthError } from "@supabase/supabase-js";

export function isExpiredSession(error: AuthError) {
  return isAuthSessionMissingError(error) || error.status === 401 ||
    error.code === "bad_jwt" || error.code === "session_expired" ||
    error.code === "session_not_found" || error.code === "refresh_token_not_found" ||
    error.code === "refresh_token_already_used";
}
