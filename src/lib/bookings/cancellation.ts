/**
 * Cancellation policy, mirroring public.cancel_session() in the database.
 *   > window hours before start  → free (credit released)
 *   ≤ window hours, policy deduct   → late, credit deducted
 *   ≤ window hours, policy approval → request goes to the coach
 */
export type CancellationOutcome = "free" | "late_deduct" | "late_approval" | "not_allowed";

export function evaluateCancellation(
  sessionStart: Date,
  settings: { cancellation_window_hours: number; late_cancellation_policy: "deduct" | "approval" },
  now: Date = new Date(),
): CancellationOutcome {
  const msUntilStart = sessionStart.getTime() - now.getTime();
  if (msUntilStart <= 0) return "not_allowed";
  if (msUntilStart >= settings.cancellation_window_hours * 3_600_000) return "free";
  return settings.late_cancellation_policy === "approval" ? "late_approval" : "late_deduct";
}

export function canSelfReschedule(
  sessionStart: Date,
  settings: { cancellation_window_hours: number },
  now: Date = new Date(),
): boolean {
  return sessionStart.getTime() - now.getTime() >= settings.cancellation_window_hours * 3_600_000;
}
