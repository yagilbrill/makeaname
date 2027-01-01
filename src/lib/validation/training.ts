import { z } from "zod";
import { isDateKey } from "@/lib/calendar/layout";
import { safeExternal, TEXT_TYPES } from "@/lib/content";

const text = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export const PROGRAM_STATUSES = ["active", "draft", "completed"] as const;
export const TOPIC_STATUSES = ["not_started", "in_progress", "needs_reinforcement", "completed"] as const;
export const PRIORITIES = ["high", "medium", "low"] as const;
export const SUMMARY_FIELDS = ["objectives", "achievements", "improvements", "recommended_exercises", "next_session_prep", "player_feedback"] as const;

export const programSchema = z.object({
  title: z.string().trim().min(2).max(120),
  // One goal per line.
  goals: z.string().max(3000).transform((v) => v.split(/\r?\n/).map((g) => g.trim()).filter(Boolean)).pipe(z.array(z.string().max(200)).max(12)),
  description: text(2000),
  recommendations: text(2000),
  progress: z.coerce.number().int().min(0).max(100),
  target_date: z.string().optional().transform((v) => v || null).refine((v) => v === null || isDateKey(v)),
  status: z.enum(PROGRAM_STATUSES),
});

export const playerTopicSchema = z.object({ status: z.enum(TOPIC_STATUSES), priority: z.enum(PRIORITIES), coach_feedback: text(1000) });
export const learningTopicSchema = z.object({ title: z.string().trim().min(2).max(80), category: text(40) });

export const summarySchema = z.object({
  ...(Object.fromEntries(SUMMARY_FIELDS.map((f) => [f, text(2000)])) as Record<(typeof SUMMARY_FIELDS)[number], ReturnType<typeof text>>),
  private_notes: z.string().trim().max(5000).optional().transform((v) => v ?? ""),
  publish: z.literal("on").optional().transform(Boolean),
});

export const contentSchema = z
  .object({
    title: z.string().trim().min(2).max(120),
    description: text(300),
    category: text(40),
    duration_minutes: z.union([z.literal(""), z.coerce.number().int().min(1).max(600)]).optional().transform((v) => v || null),
    visibility: z.enum(["draft", "selected", "all_active"]),
    format: z.enum(["link", "file", "text"]),
    text_type: z.enum(TEXT_TYPES).default("exercise"),
    external_url: text(1000),
    body: text(20_000),
    storage_path: text(200),
  })
  .refine((v) => v.format !== "link" || safeExternal(v.external_url) !== null, "invalid_link")
  .refine((v) => v.format !== "text" || v.body !== null, "text_required")
  .refine((v) => v.format !== "file" || v.storage_path !== null, "file_required");

export const idList = (values: FormDataEntryValue[]) => z.array(z.string().uuid()).max(300).safeParse([...new Set(values)]);

const CODES = ["invalid_link", "text_required", "file_required"];
export const trainingErrorCode = (error: z.ZodError) => error.issues.map((i) => i.message).find((m) => CODES.includes(m)) ?? "validation";
