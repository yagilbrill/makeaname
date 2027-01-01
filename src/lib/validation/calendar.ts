import { z } from "zod";
import { isDateKey } from "@/lib/calendar/layout";

const date = z.string().refine((v) => isDateKey(v));
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const blankable = <T extends z.ZodTypeAny>(schema: T) => z.union([z.literal(""), schema]).optional().transform((v) => (v ? (v as string) : null));
const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export const coachBookingSchema = z.object({
  player_id: z.string().uuid(),
  date,
  time,
  location_id: blankable(z.string().uuid()),
  plan: text(1000),
  idempotency_key: z.string().uuid(),
});
export const moveSchema = z.object({ date, time });
export const planSchema = z.object({ plan: text(1000) });

export const hoursSchema = z
  .object({ day_of_week: z.coerce.number().int().min(0).max(6), start_time: time, end_time: time, location_id: blankable(z.string().uuid()) })
  .refine((v) => v.end_time > v.start_time, "invalid_time_range");

export const EXCEPTION_TYPES = ["vacation", "personal", "blocked", "extra_availability"] as const;
export const exceptionSchema = z
  .object({ type: z.enum(EXCEPTION_TYPES), from_date: date, to_date: blankable(date), from_time: blankable(time), to_time: blankable(time), title: text(80) })
  .refine((v) => v.type !== "extra_availability" || (v.from_time && v.to_time), "times_required");

export const locationSchema = z.object({ name: z.string().trim().min(2).max(80), address: text(160) });

export const waitingSchema = z
  .object({ days: z.array(z.coerce.number().int().min(0).max(6)).max(7).transform((v) => [...new Set(v)].sort()), from: blankable(time), to: blankable(time), notes: text(200) })
  .refine((v) => !v.from || !v.to || v.to > v.from, "invalid_time_range");

const CODES = ["invalid_time_range", "times_required"];
export const calendarErrorCode = (error: z.ZodError) => error.issues.map((i) => i.message).find((m) => CODES.includes(m)) ?? "validation";
