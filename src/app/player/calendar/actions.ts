"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { requirePlayer } from "@/lib/auth/session";
import { toErrorCode, type ActionResult } from "@/lib/errors";
import { getMyWaiting } from "@/lib/data/waiting";
import { createClient } from "@/lib/supabase/server";
import { calendarErrorCode, waitingSchema } from "@/lib/validation/calendar";

const input = z.object({ start: z.string().datetime({ offset: true }), key: z.string().min(8).max(120), sessionId: z.string().uuid().nullable() });

/**
 * Books a time, or moves an existing session to it. The database re-checks
 * that the time is free and the package covers it, so two players tapping the
 * same time can never both get it.
 */
export async function takeSlot(start: string, key: string, sessionId: string | null): Promise<ActionResult> {
  await requirePlayer();
  const parsed = input.safeParse({ start, key, sessionId });
  if (!parsed.success) return { ok: false, error: "validation" };
  const supabase = await createClient();
  const { error } = sessionId
    ? await supabase.rpc("reschedule_session", { p_session_id: sessionId, p_new_start: start })
    : await supabase.rpc("book_session", { p_start_time: start, p_idempotency_key: key });
  // Also after a failure: the time was probably just taken, so show the current list.
  revalidatePath("/", "layout");
  return error ? { ok: false, error: toErrorCode(error) } : { ok: true };
}

/** Joins the waiting list, or changes what the player is waiting for. */
export async function saveWaiting(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requirePlayer();
  const parsed = waitingSchema.safeParse({ ...Object.fromEntries(formData), days: formData.getAll("days") });
  if (!parsed.success) return { ok: false, error: calendarErrorCode(parsed.error) };
  const v = parsed.data;
  const wanted = { preferred_days: v.days, preferred_time_start: v.from, preferred_time_end: v.to, notes: v.notes };
  const current = await getMyWaiting(ctx.player.id);
  const supabase = await createClient();
  const { error } = current
    ? await supabase.from("waiting_list").update({ ...wanted, status: "active" }).eq("id", current.id)
    : await supabase.from("waiting_list").insert({ ...wanted, player_id: ctx.player.id, coach_id: ctx.player.coach_id });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function leaveWaiting(): Promise<void> {
  const ctx = await requirePlayer();
  const supabase = await createClient();
  const { error } = await supabase.from("waiting_list").update({ status: "removed" }).eq("player_id", ctx.player.id).in("status", ["active", "notified"]);
  if (error) throw error;
  revalidatePath("/", "layout");
}
