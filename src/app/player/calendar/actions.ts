"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePlayer } from "@/lib/auth/session";
import { toErrorCode, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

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
