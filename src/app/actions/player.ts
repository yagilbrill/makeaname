"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { toErrorCode } from "@/lib/errors";

export type ProfileState = { ok?: boolean; error?: string } | undefined;

const profileSchema = z.object({
  phone: z.string().trim().max(20).optional(),
  reminders: z.boolean(),
  promo_opt_in: z.boolean(),
  last_minute_opt_in: z.boolean(),
});

/** Players edit only permitted fields, via public.update_my_player_profile(). */
export async function updateMyProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const parsed = profileSchema.safeParse({
    phone: formData.get("phone")?.toString() || undefined,
    reminders: formData.get("reminders") === "on",
    promo_opt_in: formData.get("promo_opt_in") === "on",
    last_minute_opt_in: formData.get("last_minute_opt_in") === "on",
  });
  if (!parsed.success) return { error: "validation" };
  const supabase = await createClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return { error: "not_authenticated" };
  const prefs = await supabase.from("notification_preferences").upsert({ user_id: user.user.id, reminders: parsed.data.reminders });
  if (prefs.error) return { error: toErrorCode(prefs.error) };
  const { error } = await supabase.rpc("update_my_player_profile", {
    p_phone: parsed.data.phone,
    p_promo_opt_in: parsed.data.promo_opt_in,
    p_last_minute_opt_in: parsed.data.last_minute_opt_in,
  });
  if (error) return { error: toErrorCode(error) };
  revalidatePath("/player", "layout");
  return { ok: true };
}
