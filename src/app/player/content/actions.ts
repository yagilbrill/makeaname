"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { requirePlayer } from "@/lib/auth/session";
import { toErrorCode } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

async function mark(contentId: string, action: "opened" | "completed") {
  await requirePlayer();
  if (!z.string().uuid().safeParse(contentId).success) return { message: "validation" };
  const supabase = await createClient();
  return (await supabase.rpc("mark_content_progress", { p_content_id: contentId, p_action: action })).error;
}

export async function markOpened(contentId: string): Promise<void> {
  await mark(contentId, "opened");
}

export async function markFinished(contentId: string, _prev: FormState, _formData: FormData): Promise<FormState> {
  void _formData;
  const error = await mark(contentId, "completed");
  if (error) return { ok: false, error: toErrorCode(error) };
  revalidatePath("/", "layout");
  return { ok: true };
}
