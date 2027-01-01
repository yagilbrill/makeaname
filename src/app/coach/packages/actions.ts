"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/components/ui/action-form";
import { requireCoach } from "@/lib/auth/session";
import { toErrorCode } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { templateSchema, validationCode } from "@/lib/validation/management";

/** Templates only shape future sales: packages already sold keep their own copy of the terms. */
export async function saveTemplate(templateId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireCoach();
  const parsed = templateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: validationCode(parsed.error) };
  const supabase = await createClient();
  const { data, error } = templateId
    ? await supabase.from("package_templates").update(parsed.data).eq("id", templateId).eq("coach_id", ctx.coach.id).select("id").maybeSingle()
    : await supabase.from("package_templates").insert({ ...parsed.data, coach_id: ctx.coach.id }).select("id").single();
  if (error) return { ok: false, error: toErrorCode(error) };
  if (!data) return { ok: false, error: "template_not_found" };
  revalidatePath("/coach", "layout");
  return { ok: true };
}

export async function setTemplateActive(templateId: string, active: boolean): Promise<void> {
  const ctx = await requireCoach();
  if (!z.string().uuid().safeParse(templateId).success) return;
  const supabase = await createClient();
  const { error } = await supabase
    .from("package_templates")
    .update({ status: active ? "active" : "inactive" })
    .eq("id", templateId)
    .eq("coach_id", ctx.coach.id);
  if (error) throw error;
  revalidatePath("/coach", "layout");
}
