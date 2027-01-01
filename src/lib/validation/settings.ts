import { z } from "zod";
import { coachSettingsSchema } from "@/lib/settings/defaults";

const optionalText = (max: number) =>
  z.string().trim().max(max).transform((v) => (v === "" ? null : v));

export const brandingSchema = z.object({
  business_name: z.string().trim().min(2).max(60),
  coach_name: z.string().trim().min(2).max(80),
  tagline: optionalText(80),
  phone: optionalText(20).refine((v) => v === null || /^[0-9+\-\s()]{7,20}$/.test(v), "invalid_phone"),
  email: optionalText(254).refine((v) => v === null || z.string().email().safeParse(v).success, "invalid_email"),
  default_locale: z.enum(["he", "en"]),
});

/** Form fields arrive as strings; coerce the numeric ones. */
export const trainingSettingsFormSchema = coachSettingsSchema
  .pick({
    session_duration_minutes: true,
    break_minutes: true,
    cancellation_window_hours: true,
    late_cancellation_policy: true,
    min_booking_notice_hours: true,
    max_advance_booking_days: true,
    max_sessions_per_day: true,
    session_reminder_hours: true,
    low_balance_threshold: true,
    expiry_reminder_days: true,
  })
  .extend({
    session_duration_minutes: z.coerce.number().int().min(15).max(240),
    break_minutes: z.coerce.number().int().min(0).max(120),
    cancellation_window_hours: z.coerce.number().int().min(0).max(168),
    min_booking_notice_hours: z.coerce.number().int().min(0).max(168),
    max_advance_booking_days: z.coerce.number().int().min(1).max(365),
    max_sessions_per_day: z.coerce.number().int().min(1).max(30),
    session_reminder_hours: z.coerce.number().int().min(0).max(168),
    low_balance_threshold: z.coerce.number().int().min(0).max(10),
    expiry_reminder_days: z.coerce.number().int().min(0).max(60),
  });
