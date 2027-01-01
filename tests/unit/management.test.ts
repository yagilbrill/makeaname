import { describe, expect, it } from "vitest";
import { assignSchema, packageChangeSchema, playerSchema, templateSchema, validationCode } from "@/lib/validation/management";

const key = "3f1c1f0e-6a0b-4d5e-9a51-0c9d2a7b1e11";

describe("management forms", () => {
  it("needs only a name to create a player and stores blanks as null", () => {
    const player = playerSchema.parse({ first_name: " עידו ", last_name: "לוי", email: "", phone: "", level: "", date_of_birth: "" });
    expect(player).toMatchObject({ first_name: "עידו", email: null, phone: null, level: null, date_of_birth: null, club: null });
    expect(playerSchema.safeParse({ first_name: "  ", last_name: "לוי" }).success).toBe(false);
  });
  it("normalises email and explains a bad phone number", () => {
    expect(playerSchema.parse({ first_name: "a", last_name: "b", email: "Kid@Example.com" }).email).toBe("kid@example.com");
    const bad = playerSchema.safeParse({ first_name: "a", last_name: "b", phone: "call me" });
    expect(bad.success || validationCode(bad.error)).toBe("invalid_phone");
  });
  it("treats a blank amount as the package price, never as zero", () => {
    const base = { template_id: key, method: "cash", idempotency_key: key };
    expect(assignSchema.parse({ ...base, amount: "" })).toMatchObject({ amount: undefined, paid: false });
    expect(assignSchema.parse({ ...base, amount: "0", paid: "on" })).toMatchObject({ amount: 0, paid: true });
    expect(assignSchema.safeParse({ ...base, amount: "-5" }).success).toBe(false);
  });
  it("requires a reason for every package change and a real adjustment", () => {
    const noReason = packageChangeSchema.safeParse({ change: "cancel", reason: " " });
    expect(noReason.success || validationCode(noReason.error)).toBe("reason_required");
    const zero = packageChangeSchema.safeParse({ change: "adjust", delta: "0", reason: "x" });
    expect(zero.success || validationCode(zero.error)).toBe("invalid_amount");
    expect(packageChangeSchema.safeParse({ change: "extend", expiry: "soon", reason: "x" }).success).toBe(false);
  });
  it("rejects packages with no sessions or a negative price", () => {
    const ok = { name: "חבילה", session_count: "10", price: "900", validity_days: "90" };
    expect(templateSchema.safeParse(ok).success).toBe(true);
    expect(templateSchema.safeParse({ ...ok, session_count: "0" }).success).toBe(false);
    expect(templateSchema.safeParse({ ...ok, price: "-1" }).success).toBe(false);
  });
});
