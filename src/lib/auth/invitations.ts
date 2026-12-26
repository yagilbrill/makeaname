import { createHash, randomBytes } from "node:crypto";

export const INVITATION_TTL_DAYS = 7;

/** Opaque, URL-safe invitation token. Only its hash is stored. */
export function generateInvitationToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function invitationExpiry(now: Date = new Date()): Date {
  return new Date(now.getTime() + INVITATION_TTL_DAYS * 86_400_000);
}

export type InvitationState = "valid" | "expired" | "used" | "revoked";

export function invitationState(
  inv: { expires_at: string; accepted_at: string | null; revoked_at: string | null },
  now: Date = new Date(),
): InvitationState {
  if (inv.revoked_at) return "revoked";
  if (inv.accepted_at) return "used";
  if (new Date(inv.expires_at).getTime() <= now.getTime()) return "expired";
  return "valid";
}
