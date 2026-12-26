/**
 * Package credit rules. The database (see migration 0004) is the source of
 * truth and enforces these atomically; this module mirrors the same rules
 * for display and pre-validation in the UI, and is unit tested.
 */

export type PackageStatus =
  | "pending_payment"
  | "active"
  | "expired"
  | "completed"
  | "frozen"
  | "canceled";

/** Status shown to users: "low_balance" is derived, never stored. */
export type PackageDisplayStatus = PackageStatus | "low_balance";

export interface PackageCredits {
  status: PackageStatus;
  total_credits: number;
  used_credits: number;
  reserved_credits: number;
  expires_at: string | null;
}

export function availableCredits(pkg: Pick<PackageCredits, "total_credits" | "used_credits" | "reserved_credits">): number {
  return Math.max(0, pkg.total_credits - pkg.used_credits - pkg.reserved_credits);
}

export function isExpired(pkg: Pick<PackageCredits, "status" | "expires_at">, now: Date = new Date()): boolean {
  if (pkg.status === "expired") return true;
  return pkg.expires_at !== null && new Date(pkg.expires_at).getTime() < now.getTime();
}

export function daysUntilExpiry(expiresAt: string | null, now: Date = new Date()): number | null {
  if (!expiresAt) return null;
  return Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / 86_400_000);
}

export function packageDisplayStatus(
  pkg: PackageCredits,
  lowBalanceThreshold: number,
  now: Date = new Date(),
): PackageDisplayStatus {
  if (pkg.status === "active") {
    if (isExpired(pkg, now)) return "expired";
    if (pkg.used_credits >= pkg.total_credits) return "completed";
    if (availableCredits(pkg) <= lowBalanceThreshold) return "low_balance";
  }
  return pkg.status;
}

export type EligibilityReason =
  | "eligible"
  | "no_package"
  | "pending_payment"
  | "no_credits"
  | "expired"
  | "frozen"
  | "player_inactive";

/**
 * Can this player book a session ending at `sessionEnd`?
 * Mirrors the package selection in public.book_session().
 */
export function bookingEligibility(
  packages: PackageCredits[],
  options: { playerStatus?: string; sessionEnd?: Date; now?: Date } = {},
): { eligible: boolean; reason: EligibilityReason; packageIndex: number | null } {
  const now = options.now ?? new Date();
  const sessionEnd = options.sessionEnd ?? now;
  if (options.playerStatus && !["active", "invited"].includes(options.playerStatus)) {
    return { eligible: false, reason: "player_inactive", packageIndex: null };
  }

  const candidates = packages
    .map((pkg, index) => ({ pkg, index }))
    .filter(
      ({ pkg }) =>
        pkg.status === "active" &&
        availableCredits(pkg) > 0 &&
        pkg.expires_at !== null &&
        new Date(pkg.expires_at).getTime() >= sessionEnd.getTime(),
    )
    .sort((a, b) => new Date(a.pkg.expires_at!).getTime() - new Date(b.pkg.expires_at!).getTime());

  if (candidates.length > 0) {
    return { eligible: true, reason: "eligible", packageIndex: candidates[0].index };
  }

  // Explain the most relevant reason.
  if (packages.length === 0) return { eligible: false, reason: "no_package", packageIndex: null };
  if (packages.some((p) => p.status === "active" && !isExpired(p, now) && availableCredits(p) === 0)) {
    return { eligible: false, reason: "no_credits", packageIndex: null };
  }
  if (packages.some((p) => p.status === "frozen")) return { eligible: false, reason: "frozen", packageIndex: null };
  if (packages.some((p) => p.status === "pending_payment")) {
    return { eligible: false, reason: "pending_payment", packageIndex: null };
  }
  if (packages.some((p) => p.status === "expired" || (p.status === "active" && isExpired(p, now)))) {
    return { eligible: false, reason: "expired", packageIndex: null };
  }
  if (packages.some((p) => p.status === "completed")) return { eligible: false, reason: "no_credits", packageIndex: null };
  return { eligible: false, reason: "no_package", packageIndex: null };
}

export type PackageWarning = "two_left" | "one_left" | "expiring_soon" | "expired";

export function packageWarnings(
  pkg: PackageCredits,
  options: { expiryReminderDays?: number; now?: Date } = {},
): PackageWarning[] {
  const now = options.now ?? new Date();
  const reminderDays = options.expiryReminderDays ?? 7;
  const warnings: PackageWarning[] = [];
  if (pkg.status !== "active" && pkg.status !== "expired") return warnings;
  if (isExpired(pkg, now)) return ["expired"];
  const available = availableCredits(pkg);
  if (available === 2) warnings.push("two_left");
  if (available === 1) warnings.push("one_left");
  const days = daysUntilExpiry(pkg.expires_at, now);
  if (days !== null && days <= reminderDays) warnings.push("expiring_soon");
  return warnings;
}

/** Renewal is suggested at ≤2 remaining credits or close to expiry. */
export function shouldSuggestRenewal(
  pkg: PackageCredits | null,
  options: { expiryReminderDays?: number; lowBalanceThreshold?: number; now?: Date } = {},
): boolean {
  if (!pkg) return true;
  if (pkg.status !== "active") return pkg.status !== "pending_payment" && pkg.status !== "frozen";
  const now = options.now ?? new Date();
  if (isExpired(pkg, now)) return true;
  if (availableCredits(pkg) <= (options.lowBalanceThreshold ?? 2)) return true;
  const days = daysUntilExpiry(pkg.expires_at, now);
  return days !== null && days <= (options.expiryReminderDays ?? 7);
}

export function progressPercent(used: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((used / total) * 100)));
}
