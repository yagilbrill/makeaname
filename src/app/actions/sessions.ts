"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toErrorCode, type ActionResult } from "@/lib/errors";

const uuid = z.string().uuid();
const reason = z.string().trim().max(500).optional();

/**
 * All session state changes go through the transactional database functions
 * (public.complete_session / public.cancel_session), which check ownership,
 * move package credits atomically and are idempotent on repeat calls.
 */
export async function completeSessionAction(sessionId: string): Promise<ActionResult> {
  if (!uuid.safeParse(sessionId).success) return { ok: false, error: "validation" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("complete_session", { p_session_id: sessionId });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/coach", "layout");
  return { ok: true };
}

export async function cancelSessionAction(sessionId: string, cancelReason?: string): Promise<ActionResult> {
  if (!uuid.safeParse(sessionId).success || !reason.safeParse(cancelReason).success) {
    return { ok: false, error: "validation" };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_session", {
    p_session_id: sessionId,
    p_reason: cancelReason || undefined,
  });
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}
