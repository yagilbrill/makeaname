import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => v || null);
const optionalPhone = optionalText(20).refine((v) => v === null || /^[0-9+\-\s()]{7,20}$/.test(v), "invalid_phone");
const optionalEmail = optionalText(254)
  .transform((v) => v?.toLowerCase() ?? null)
  .refine((v) => v === null || z.string().email().safeParse(v).success, "invalid_email");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((v) => !Number.isNaN(Date.parse(v)));

export const PLAYER_LEVELS = ["beginner", "intermediate", "advanced", "professional"] as const;
export const PAYMENT_METHODS = ["cash", "bit", "bank_transfer", "credit_card", "other"] as const;

export const playerSchema = z.object({
  first_name: z.string().trim().min(1).max(60),
  last_name: z.string().trim().min(1).max(60),
  phone: optionalPhone,
  email: optionalEmail,
  date_of_birth: z.union([z.literal(""), isoDate]).optional().transform((v) => v || null),
  position: optionalText(60),
  level: z.union([z.literal(""), z.enum(PLAYER_LEVELS)]).optional().transform((v) => v || null),
  club: optionalText(80),
  goals: optionalText(1000),
  guardian_name: optionalText(80),
  guardian_relation: optionalText(40),
  guardian_phone: optionalPhone,
  guardian_email: optionalEmail,
});

export const playerStatusSchema = z.enum(["active", "inactive", "archived"]);

export const templateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: optionalText(300),
  session_count: z.coerce.number().int().min(1).max(500),
  price: z.coerce.number().min(0).max(1_000_000),
  validity_days: z.coerce.number().int().min(1).max(1095),
});

export const assignSchema = z.object({
  template_id: z.string().uuid(),
  paid: z.literal("on").optional().transform(Boolean),
  method: z.enum(PAYMENT_METHODS),
  // Blank means "use the package price"; coercing "" would silently record 0.
  amount: z.string().trim().optional().transform((v) => (v ? Number(v) : undefined))
    .refine((v) => v === undefined || (Number.isFinite(v) && v >= 0 && v <= 1_000_000)),
  notes: optionalText(300),
  idempotency_key: z.string().uuid(),
});

const reason = z.string().trim().min(1, "reason_required").max(300);
export const packageChangeSchema = z.discriminatedUnion("change", [
  z.object({ change: z.literal("adjust"), delta: z.coerce.number().int().min(-500).max(500).refine((n) => n !== 0, "invalid_amount"), reason }),
  z.object({ change: z.literal("extend"), expiry: isoDate, reason }),
  z.object({ change: z.literal("freeze"), reason }),
  z.object({ change: z.literal("unfreeze"), reason }),
  z.object({ change: z.literal("cancel"), reason }),
]);

const FIELD_ERRORS = ["invalid_phone", "reason_required", "invalid_amount"];
export function validationCode(error: z.ZodError): string {
  return error.issues.map((i) => i.message).find((m) => FIELD_ERRORS.includes(m)) ?? "validation";
}
