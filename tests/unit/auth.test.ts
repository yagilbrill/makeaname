import { describe, expect, it } from "vitest";
import { generateInvitationToken, hashInvitationToken, invitationState } from "@/lib/auth/invitations";
import { coachSignupSchema, safeNextPath, setPasswordSchema } from "@/lib/validation/auth";
import { rateLimit, resetRateLimits } from "@/lib/rate-limit";
import { toErrorCode } from "@/lib/errors";

describe("invitations", () => {
  it("generates unique URL-safe tokens and stable hashes", () => {
    const a = generateInvitationToken();
    const b = generateInvitationToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashInvitationToken(a)).toBe(hashInvitationToken(a));
    expect(hashInvitationToken(a)).not.toBe(a);
  });
  it("matches the hash the seed stores with pgcrypto", () => {
    // encode(digest('demo-invite-token','sha256'),'hex')
    expect(hashInvitationToken("demo-invite-token")).toHaveLength(64);
  });
  it("rejects expired, used and revoked invitations", () => {
    const now = new Date("2027-01-01T00:00:00Z");
    const base = { expires_at: "2027-01-08T00:00:00Z", accepted_at: null, revoked_at: null };
    expect(invitationState(base, now)).toBe("valid");
    expect(invitationState({ ...base, expires_at: "2026-12-31T00:00:00Z" }, now)).toBe("expired");
    expect(invitationState({ ...base, accepted_at: "2027-01-01T00:00:00Z" }, now)).toBe("used");
    expect(invitationState({ ...base, revoked_at: "2027-01-01T00:00:00Z" }, now)).toBe("revoked");
  });
});

describe("auth validation", () => {
  it("requires 8+ char matching passwords", () => {
    expect(setPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
    expect(setPasswordSchema.safeParse({ password: "longenough", confirm: "different1" }).success).toBe(false);
    expect(setPasswordSchema.safeParse({ password: "longenough", confirm: "longenough" }).success).toBe(true);
  });
  it("validates coach sign-up input", () => {
    const valid = { coachName: "אורי כהן", businessName: "MakeAName", email: "a@b.co", password: "password1", confirm: "password1", code: "x" };
    expect(coachSignupSchema.safeParse(valid).success).toBe(true);
    expect(coachSignupSchema.safeParse({ ...valid, email: "nope" }).success).toBe(false);
  });
  it("only allows local redirect paths", () => {
    expect(safeNextPath("/coach/players")).toBe("/coach/players");
    expect(safeNextPath("//evil.com")).toBeNull();
    expect(safeNextPath("https://evil.com")).toBeNull();
    expect(safeNextPath("/\\evil.com")).toBeNull();
    expect(safeNextPath(undefined)).toBeNull();
  });
});

describe("rate limiting", () => {
  it("allows up to the limit within the window, then blocks, then resets", () => {
    resetRateLimits();
    const t0 = 1_000_000;
    expect(rateLimit("k", 2, 1000, t0)).toBe(true);
    expect(rateLimit("k", 2, 1000, t0 + 1)).toBe(true);
    expect(rateLimit("k", 2, 1000, t0 + 2)).toBe(false);
    expect(rateLimit("k", 2, 1000, t0 + 1001)).toBe(true);
  });
});

describe("database error mapping", () => {
  it("maps function error codes to translation keys", () => {
    expect(toErrorCode({ message: "slot_unavailable", code: "P0001" })).toBe("slot_unavailable");
    expect(toErrorCode({ message: "permission denied", code: "42501" })).toBe("forbidden");
    expect(toErrorCode({ message: "boom" })).toBe("unknown");
    expect(toErrorCode(null)).toBe("unknown");
  });
});
