import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const passwordSchema = z.string().min(8).max(72);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(72),
});

export const setPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });

export const coachSignupSchema = z
  .object({
    coachName: z.string().trim().min(2).max(80),
    businessName: z.string().trim().min(2).max(80),
    email: emailSchema,
    password: passwordSchema,
    confirm: z.string(),
    code: z.string().min(1).max(200),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "mismatch" });

/** Local, safe redirect targets only (prevents open redirects). */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return null;
  return next;
}
