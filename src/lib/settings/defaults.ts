import { z } from "zod";

/** Mirrors the default of coaches.settings in the core schema migration. */
export const coachSettingsSchema = z.object({
  session_duration_minutes: z.number().int().min(15).max(240).default(60),
  break_minutes: z.number().int().min(0).max(120).default(15),
  cancellation_window_hours: z.number().int().min(0).max(168).default(24),
  late_cancellation_policy: z.enum(["deduct", "approval"]).default("deduct"),
  min_booking_notice_hours: z.number().int().min(0).max(168).default(3),
  max_advance_booking_days: z.number().int().min(1).max(365).default(30),
  max_sessions_per_day: z.number().int().min(1).max(30).default(8),
  default_package_validity_days: z.number().int().min(1).max(730).default(90),
  low_balance_threshold: z.number().int().min(0).max(10).default(2),
  expiry_reminder_days: z.number().int().min(0).max(60).default(7),
  session_reminder_hours: z.number().int().min(0).max(168).default(24),
  inactive_player_days: z.number().int().min(1).max(365).default(21),
});

export type CoachSettings = z.infer<typeof coachSettingsSchema>;

export const DEFAULT_COACH_SETTINGS: CoachSettings = coachSettingsSchema.parse({});

/** Parse stored JSON settings, filling any missing / invalid key with its default. */
export function resolveCoachSettings(raw: unknown): CoachSettings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const result: Record<string, unknown> = { ...DEFAULT_COACH_SETTINGS };
  for (const key of Object.keys(coachSettingsSchema.shape) as (keyof CoachSettings)[]) {
    const parsed = coachSettingsSchema.shape[key].safeParse(input[key]);
    if (parsed.success && input[key] !== undefined) result[key] = parsed.data;
  }
  return result as CoachSettings;
}

/** Business growth target used for the capacity indicator on the dashboard. */
export const PLAYER_CAPACITY_TARGET = 30;
