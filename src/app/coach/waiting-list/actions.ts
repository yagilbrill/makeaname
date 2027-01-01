"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCoach } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function removeWaiting(id: string): Promise<void> {
  const ctx = await requireCoach();
  if (!z.string().uuid().safeParse(id).success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("waiting_list").update({ status: "removed" }).eq("id", id).eq("coach_id", ctx.coach.id);
  if (error) throw error;
  revalidatePath("/", "layout");
}
