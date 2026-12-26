import { describe, expect, it } from "vitest";
import {
  availableCredits,
  bookingEligibility,
  daysUntilExpiry,
  isExpired,
  packageDisplayStatus,
  packageWarnings,
  progressPercent,
  shouldSuggestRenewal,
  type PackageCredits,
} from "@/lib/packages/credits";

const NOW = new Date("2027-03-01T10:00:00Z");
const inDays = (d: number) => new Date(NOW.getTime() + d * 86_400_000).toISOString();

function pkg(overrides: Partial<PackageCredits> = {}): PackageCredits {
  return { status: "active", total_credits: 8, used_credits: 0, reserved_credits: 0, expires_at: inDays(30), ...overrides };
}

describe("availableCredits", () => {
  it("is total - used - reserved", () => {
    expect(availableCredits(pkg({ used_credits: 3, reserved_credits: 2 }))).toBe(3);
  });
  it("never goes negative", () => {
    expect(availableCredits(pkg({ total_credits: 2, used_credits: 2, reserved_credits: 1 }))).toBe(0);
  });
});

describe("expiration", () => {
  it("detects expiry by date even when status is still active", () => {
    expect(isExpired(pkg({ expires_at: inDays(-1) }), NOW)).toBe(true);
    expect(isExpired(pkg(), NOW)).toBe(false);
  });
  it("counts days until expiry", () => {
    expect(daysUntilExpiry(inDays(7), NOW)).toBe(7);
    expect(daysUntilExpiry(null, NOW)).toBeNull();
  });
});

describe("packageDisplayStatus", () => {
  it("derives low balance from the threshold", () => {
    expect(packageDisplayStatus(pkg({ used_credits: 6 }), 2, NOW)).toBe("low_balance");
    expect(packageDisplayStatus(pkg({ used_credits: 5 }), 2, NOW)).toBe("active");
  });
  it("shows expired and completed states", () => {
    expect(packageDisplayStatus(pkg({ expires_at: inDays(-2) }), 2, NOW)).toBe("expired");
    expect(packageDisplayStatus(pkg({ used_credits: 8 }), 2, NOW)).toBe("completed");
  });
  it("keeps non-active statuses as stored", () => {
    expect(packageDisplayStatus(pkg({ status: "pending_payment" }), 2, NOW)).toBe("pending_payment");
  });
});

describe("bookingEligibility", () => {
  it("is eligible with an active package that has credits and covers the session", () => {
    const r = bookingEligibility([pkg()], { now: NOW, sessionEnd: new Date(inDays(5)) });
    expect(r).toEqual({ eligible: true, reason: "eligible", packageIndex: 0 });
  });
  it("blocks without any package", () => {
    expect(bookingEligibility([], { now: NOW }).reason).toBe("no_package");
  });
  it("blocks when all credits are used or reserved", () => {
    expect(bookingEligibility([pkg({ used_credits: 6, reserved_credits: 2 })], { now: NOW }).reason).toBe("no_credits");
  });
  it("blocks pending payment (pending payment does not activate a package)", () => {
    expect(bookingEligibility([pkg({ status: "pending_payment", expires_at: null })], { now: NOW }).reason).toBe("pending_payment");
  });
  it("blocks expired packages", () => {
    expect(bookingEligibility([pkg({ status: "expired", expires_at: inDays(-3) })], { now: NOW }).reason).toBe("expired");
    expect(bookingEligibility([pkg({ expires_at: inDays(-3) })], { now: NOW }).reason).toBe("expired");
  });
  it("blocks a session that ends after the package expires", () => {
    const r = bookingEligibility([pkg({ expires_at: inDays(2) })], { now: NOW, sessionEnd: new Date(inDays(3)) });
    expect(r.eligible).toBe(false);
  });
  it("blocks inactive players", () => {
    expect(bookingEligibility([pkg()], { now: NOW, playerStatus: "inactive" }).reason).toBe("player_inactive");
  });
  it("chooses the earliest-expiring eligible package (same rule as the database)", () => {
    const packages = [pkg({ expires_at: inDays(60) }), pkg({ expires_at: inDays(10) }), pkg({ expires_at: inDays(5), used_credits: 8 })];
    expect(bookingEligibility(packages, { now: NOW }).packageIndex).toBe(1);
  });
});

describe("warnings and renewal", () => {
  it("warns at two and one remaining", () => {
    expect(packageWarnings(pkg({ used_credits: 6 }), { now: NOW })).toContain("two_left");
    expect(packageWarnings(pkg({ used_credits: 7 }), { now: NOW })).toContain("one_left");
  });
  it("warns when expiring within the reminder window", () => {
    expect(packageWarnings(pkg({ expires_at: inDays(5) }), { now: NOW, expiryReminderDays: 7 })).toContain("expiring_soon");
    expect(packageWarnings(pkg({ expires_at: inDays(9) }), { now: NOW, expiryReminderDays: 7 })).not.toContain("expiring_soon");
  });
  it("reports only 'expired' once expired", () => {
    expect(packageWarnings(pkg({ expires_at: inDays(-1), used_credits: 7 }), { now: NOW })).toEqual(["expired"]);
  });
  it("suggests renewal at low balance, near expiry, or without a package", () => {
    expect(shouldSuggestRenewal(null)).toBe(true);
    expect(shouldSuggestRenewal(pkg({ used_credits: 6 }), { now: NOW })).toBe(true);
    expect(shouldSuggestRenewal(pkg({ expires_at: inDays(3) }), { now: NOW })).toBe(true);
    expect(shouldSuggestRenewal(pkg(), { now: NOW })).toBe(false);
    expect(shouldSuggestRenewal(pkg({ status: "pending_payment" }), { now: NOW })).toBe(false);
  });
  it("computes progress percent safely", () => {
    expect(progressPercent(5, 8)).toBe(63);
    expect(progressPercent(0, 0)).toBe(0);
    expect(progressPercent(9, 8)).toBe(100);
  });
});
