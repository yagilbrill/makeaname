import type { Dictionary } from "@/i18n/dictionaries/he";

/** Error codes raised by the database functions (see migration 0004). */
const KNOWN_CODES = new Set<keyof Dictionary["errors"]>([
  "forbidden",
  "not_authenticated",
  "slot_unavailable",
  "no_eligible_package",
  "player_inactive",
  "session_not_found",
  "session_not_cancelable",
  "session_already_started",
  "session_not_completable",
  "reschedule_window_passed",
  "package_expires_before_session",
  "reason_required",
  "credits_below_committed",
  "invalid_phone",
  "validation",
  "player_not_found",
  "template_not_found",
  "package_not_found",
  "package_not_extendable",
  "package_has_booked_sessions",
  "expiry_in_past",
  "payment_not_found",
  "payment_not_pending",
  "invalid_payment_method",
  "invalid_amount",
  "invalid_time_range",
  "location_not_found",
  "session_not_reschedulable",
  "content_not_found",
]);

export type AppErrorCode = keyof Dictionary["errors"];

/** Map a Supabase/PostgREST error to a translatable error code. */
export function toErrorCode(error: { message?: string; code?: string } | null | undefined): AppErrorCode {
  if (!error) return "unknown";
  const message = (error.message ?? "").trim();
  if (KNOWN_CODES.has(message as AppErrorCode)) return message as AppErrorCode;
  if (error.code === "42501") return "forbidden";
  if (error.code === "23514" || error.code === "22P02") return "validation";
  return "unknown";
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string };
