"use server";

import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { brandingSchema, trainingSettingsFormSchema } from "@/lib/validation/settings";
import type { Json } from "@/types/database";

export type SettingsState = { ok?: boolean; error?: string } | undefined;

export async function saveBranding(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const ctx = await requireCoach();
  const parsed = brandingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    return { error: msg === "invalid_phone" ? "invalid_phone" : "validation" };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("coaches").update(parsed.data).eq("id", ctx.coach.id);
  if (error) return { error: "unknown" };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveTrainingSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const ctx = await requireCoach();
  const parsed = trainingSettingsFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "validation" };
  const supabase = await createClient();
  const merged: { [key: string]: Json } = { ...ctx.settings, ...parsed.data };
  const { error } = await supabase.from("coaches").update({ settings: merged }).eq("id", ctx.coach.id);
  if (error) return { error: "unknown" };
  revalidatePath("/coach", "layout");
  return { ok: true };
}
